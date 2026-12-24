"""Drive the real command, with a pretend provider, the way the Settings page does."""

import asyncio
import os
import re
import signal
import socket
import subprocess
import sys
from collections.abc import Generator
from pathlib import Path
from typing import Any

import httpx
import pytest
from fake_provider import ANSWER, GOOD_KEY
from memory_keys import MemoryKeys

from pertune.api.app import create_app, protect
from pertune.api.session import Session
from pertune.llm import KeyStore
from pertune.store import Database

SECRET = "typed-key-91c2-never-show"  # noqa: S105


class App:
    def __init__(self, folder: Path) -> None:
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        (folder / "web").mkdir()
        (folder / "web" / "index.html").write_text("Pertune")
        self.data_dir = folder / "data"
        self.process = subprocess.Popen(
            [sys.executable, str(Path(__file__).parent / "demo_app.py"), str(folder / "web")],
            env={
                **os.environ,
                "PERTUNE_PORT": str(port),
                "PERTUNE_NO_BROWSER": "1",
                "PERTUNE_DATA_DIR": str(self.data_dir),
            },
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        assert self.process.stdout is not None
        self.output = ""
        while not (link := re.search(r"#code=(\S+)\n", self.output)):
            line = self.process.stdout.readline()
            assert line, self.output
            self.output += line
        fake = re.search(r"fake provider: (\S+)", self.output)
        assert fake
        self.fake_url = fake[1]
        self.seen: list[str] = []
        self.http = httpx.Client(base_url=f"http://127.0.0.1:{port}", trust_env=False, timeout=20)
        token = self.http.post("/api/session", json={"code": link[1]}).json()["token"]
        self.http.headers["X-Pertune-Session"] = token

    def call(self, method: str, path: str, body: Any = None, expect: int = 200) -> Any:
        response = self.http.request(method, f"/api/ai{path}", json=body)
        self.seen.append(f"{response.headers} {response.text}")
        assert response.status_code == expect, response.text
        return response.json()

    def add(self, kind: str, base_url: str | None = None, key: str | None = None) -> str:
        body = {"kind": kind, "base_url": base_url}
        added = self.call("POST", "/providers", body)["providers"][-1]["id"]
        if key:
            self.call("PUT", f"/providers/{added}/key", {"key": key})
        return added

    def stop(self) -> str:
        self.http.close()
        self.process.send_signal(signal.SIGINT)
        rest, _ = self.process.communicate(timeout=15)
        return self.output + rest


@pytest.fixture
def app(tmp_path: Path) -> Generator[App]:
    app = App(tmp_path)
    try:
        yield app
    finally:
        app.process.kill()
        app.process.wait()


def test_a_new_app_is_safe_and_empty(app: App) -> None:
    settings = app.call("GET", "")
    assert settings["enabled"] is True
    assert settings["monthly_limit"] == settings["spent"] == 0
    assert settings["providers"] == []
    assert app.call("POST", "/try", expect=404) == {"detail": "default-model-missing"}


def test_ollama_works_without_key_or_budget(app: App) -> None:
    ollama = app.add("ollama")
    models = {m["id"]: m["on_this_machine"] for m in app.call("GET", f"/providers/{ollama}/models")}
    assert models == {"local:4b": True, "far:big": False, "gone:cloud": False}
    app.call("PUT", "/default-model", {"provider_id": ollama, "model": "local:4b"})
    result = app.call("POST", "/try")
    assert (result["answer"], result["cost"]) == (ANSWER, 0)

    app.call("PATCH", "", {"enabled": False})
    assert app.call("POST", "/try", expect=409) == {"detail": "ai-off"}
    outcomes = [call["outcome"] for call in app.call("GET", "/calls")]
    assert outcomes == ["ai-off", "ok"]
    report = app.call("GET", "/usage")
    assert report["months"] == [report["month"]]
    (line,) = report["lines"]
    assert (line["calls"], line["blocked"]) == (1, 1)
    assert (line["input_tokens"], line["output_tokens"]) == (20, 10)
    assert app.call("GET", "/usage?month=2001-01")["lines"] == []
    app.call("GET", "/usage?month=abc", expect=422)


def test_openrouter_needs_a_good_key_and_a_budget(app: App) -> None:
    router = app.add("openrouter", key=SECRET)
    # Its model list is public; a wrong key must still be noticed.
    assert app.call("GET", f"/providers/{router}/models")
    assert app.call("POST", f"/providers/{router}/check", expect=409) == {"detail": "bad-key"}
    app.call("PUT", f"/providers/{router}/key", {"key": GOOD_KEY})
    assert app.call("POST", f"/providers/{router}/check") == {"key_confirmed": True}

    app.call("PUT", "/default-model", {"provider_id": router, "model": "demo/paid"})
    assert app.call("POST", "/try", expect=409) == {"detail": "over-limit"}
    app.call("PATCH", "", {"monthly_limit": 1_000_000})
    result = app.call("POST", "/try")
    assert (result["cost"], result["estimated"]) == (20, False)
    assert app.call("GET", "")["spent"] == 20


def test_gemini_asks_about_the_plan_first(app: App) -> None:
    gemini = app.add("gemini", key=SECRET)
    assert app.call("POST", f"/providers/{gemini}/check", expect=409) == {"detail": "bad-key"}
    app.call("PUT", f"/providers/{gemini}/key", {"key": GOOD_KEY})
    app.call("PUT", "/default-model", {"provider_id": gemini, "model": "demo-model"})
    assert app.call("POST", "/try", expect=409) == {"detail": "price-unknown"}
    app.call("PATCH", f"/providers/{gemini}", {"free": True})
    assert app.call("POST", "/try")["cost"] == 0


def test_changing_the_address_forgets_the_key(app: App) -> None:
    custom = app.add("custom", f"{app.fake_url}/custom", GOOD_KEY)
    body = {"base_url": f"{app.fake_url}/other"}
    changed = app.call("PATCH", f"/providers/{custom}", body)["providers"][0]
    assert changed["has_key"] is False
    back = app.call("PATCH", f"/providers/{custom}", {"base_url": f"{app.fake_url}/custom"})
    assert back["providers"][0]["has_key"] is False


@pytest.mark.parametrize(
    ("kind", "address"),
    [
        ("gemini", "https://evil.example"),
        ("openrouter", "http://127.0.0.1:1"),
        ("ollama", "https://ollama.example"),
        ("custom", "http://ai.example"),
        ("custom", None),
    ],
)
def test_addresses_are_checked_when_saved(app: App, kind: str, address: str | None) -> None:
    body = {"kind": kind, "base_url": address}
    assert app.call("POST", "/providers", body, expect=409) == {"detail": "address-refused"}


def test_a_key_never_comes_back_out(app: App) -> None:
    """Send keys through every path, also failing ones, then search everything visible."""
    app.call("PATCH", "", {"monthly_limit": 1_000_000})
    for area in ("error", "busy", "drop", "redirect", "huge", "custom"):
        for key in (SECRET, GOOD_KEY):
            custom = app.add("custom", f"{app.fake_url}/{area}", key)
            app.call("PUT", f"/providers/{custom}/price", {"model": "m", "input": 1, "output": 1})
            app.call("PUT", "/default-model", {"provider_id": custom, "model": "m"})
            for method, path in (
                ("POST", f"/providers/{custom}/check"),
                ("GET", f"/providers/{custom}/models"),
                ("POST", "/try"),
            ):
                response = app.http.request(method, f"/api/ai{path}")
                assert response.status_code in (200, 409)
                app.seen.append(f"{response.headers} {response.text}")
    # The pretend provider repeats the key inside a normal answer too.
    assert any(ANSWER in seen for seen in app.seen)

    for bad in ({"key": f"{SECRET} with space"}, {"key": [SECRET]}, {"wrong": SECRET}):
        app.call("PUT", f"/providers/{custom}/key", bad, expect=422)
    app.call("GET", "")
    app.call("GET", "/calls")
    app.call("DELETE", f"/providers/{custom}")

    everything = "\n".join(app.seen) + app.stop()
    for file in app.data_dir.rglob("*"):
        if file.is_file():
            everything += file.read_bytes().decode("latin-1")
    assert "m" in everything
    for hidden in (SECRET, GOOD_KEY):
        assert hidden not in everything


def test_questions_and_answers_are_not_stored(app: App) -> None:
    ollama = app.add("ollama")
    app.call("PUT", "/default-model", {"provider_id": ollama, "model": "local:4b"})
    result = app.call("POST", "/try")
    app.stop()
    stored = b"".join(f.read_bytes() for f in app.data_dir.rglob("*") if f.is_file())
    assert b"local:4b" in stored
    assert result["prompt"].encode() not in stored
    assert result["answer"].encode() not in stored


def test_unused_keys_are_erased_from_the_key_store(tmp_path: Path) -> None:
    backend, session = MemoryKeys(), Session()
    app = protect(create_app(Database(tmp_path), KeyStore(backend), session), session, 4747)

    async def use_settings() -> None:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app), base_url="http://127.0.0.1:4747"
        ) as http:
            http.headers["X-Pertune-Session"] = session.exchange(session.code) or ""
            new = {"kind": "custom", "base_url": "https://one.example"}
            added = await http.post("/api/ai/providers", json=new)
            path = f"/api/ai/providers/{added.json()['providers'][0]['id']}"

            await http.put(f"{path}/key", json={"key": SECRET})
            assert list(backend.saved.values()) == [SECRET]
            await http.patch(path, json={"base_url": "https://two.example"})
            assert backend.saved == {}

            await http.put(f"{path}/key", json={"key": SECRET})
            assert list(backend.saved.values()) == [SECRET]
            await http.delete(path)
            assert backend.saved == {}

    asyncio.run(use_settings())
