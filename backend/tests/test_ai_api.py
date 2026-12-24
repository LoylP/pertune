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

    def add(self, catalog: str, base_url: str | None = None, key: str | None = None) -> str:
        body = {"catalog": catalog, "base_url": base_url}
        added = self.call("POST", "/providers", body)["providers"][-1]["id"]
        if key:
            self.call("PUT", f"/providers/{added}/key", {"key": key})
        return added

    def connect(self, provider: str) -> Any:
        """The models of this provider after checking the key and asking for them."""
        return self.one(self.call("POST", f"/providers/{provider}/connect"), provider)

    def one(self, models: Any, provider: str) -> Any:
        return next(p for p in models["providers"] if p["provider_id"] == provider)

    def problems(self, models: Any) -> dict[str, str | None]:
        return {
            f"{p['name']} {m['id']}": m["problem"] for p in models["providers"] for m in p["models"]
        }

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
    models = {m["id"]: m["on_this_machine"] for m in app.connect(ollama)["models"]}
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
    assert (app.connect(router)["problem"], app.connect(router)["models"]) == ("bad-key", [])
    app.call("PUT", f"/providers/{router}/key", {"key": GOOD_KEY})
    assert app.connect(router)["problem"] is None

    app.call("PUT", "/default-model", {"provider_id": router, "model": "demo/paid"})
    assert app.call("POST", "/try", expect=409) == {"detail": "over-limit"}
    app.call("PATCH", "", {"monthly_limit": 1_000_000})
    result = app.call("POST", "/try")
    assert (result["cost"], result["estimated"]) == (20, False)
    assert app.call("GET", "")["spent"] == 20


def test_gemini_asks_about_the_plan_first(app: App) -> None:
    gemini = app.add("gemini", key=SECRET)
    assert app.connect(gemini)["problem"] == "bad-key"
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
    ("catalog", "address"),
    [
        ("gemini", "https://evil.example"),
        ("openrouter", "http://127.0.0.1:1"),
        ("openai", "https://evil.example"),
        ("lmstudio", "https://ai.example"),
        ("ollama", "https://ollama.example"),
        ("custom", "http://ai.example"),
        ("custom", None),
    ],
)
def test_addresses_are_checked_when_saved(app: App, catalog: str, address: str | None) -> None:
    body = {"catalog": catalog, "base_url": address}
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
                ("POST", f"/providers/{custom}/connect"),
                ("GET", "/models"),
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
            new = {"catalog": "custom", "base_url": "https://one.example"}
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


# Many providers, one list


def test_models_of_every_connected_provider_are_in_one_list(app: App) -> None:
    app.call("PATCH", "", {"monthly_limit": 1_000_000})
    app.call("POST", "/prices")
    for catalog in ("openai", "anthropic", "together"):
        app.connect(app.add(catalog, key=GOOD_KEY))
    app.connect(app.add("ollama"))
    broken = app.add("custom", f"{app.fake_url}/error", GOOD_KEY)
    assert app.connect(broken)["problem"] == "provider-error"

    problems = app.problems(app.call("GET", "/models"))
    assert problems == {
        "OpenAI demo-model": None,
        "OpenAI demo-new": "price-unknown",
        "Anthropic demo-model": "price-unknown",
        "Together AI demo-model": "price-unknown",
        "Ollama local:4b": None,
        "Ollama far:big": "price-unknown",
        "Ollama gone:cloud": "price-unknown",
    }


def test_a_public_price_is_a_starting_point_the_user_can_replace(app: App) -> None:
    openai = app.add("openai", key=GOOD_KEY)
    app.call("POST", "/prices")
    model = app.connect(openai)["models"][0]
    # The dearest tier counts, and without a budget nothing with a price can be used.
    assert model["price"] == {"input": 3_000_000, "output": 4_000_000}
    assert (model["price_source"], model["problem"]) == ("reference", "over-limit")
    choice = {"provider_id": openai, "model": "demo-model"}
    assert app.call("POST", "/try", choice, expect=409) == {"detail": "over-limit"}

    app.call("PATCH", "", {"monthly_limit": 1_000_000})
    result = app.call("POST", "/try", choice)
    assert (result["cost"], result["estimated"]) == (20 * 3 + 10 * 4, True)

    mine = {"model": "demo-model", "input": 5_000_000, "output": 6_000_000}
    model = app.one(app.call("PUT", f"/providers/{openai}/price", mine), openai)["models"][0]
    assert (model["price"]["input"], model["price_source"]) == (5_000_000, "user")
    assert app.call("POST", "/try", choice)["cost"] == 20 * 5 + 10 * 6
    # The price list also names another address for this provider.
    assert app.call("GET", "")["providers"][0]["base_url"] == f"{app.fake_url}/openai"


def test_trying_another_model_keeps_the_default(app: App) -> None:
    ollama = app.add("ollama")
    app.call("PUT", "/default-model", {"provider_id": ollama, "model": "local:4b"})
    other = {"provider_id": ollama, "model": "other:4b"}
    assert app.call("POST", "/try", other)["model"] == "other:4b"
    assert app.call("GET", "")["default_model"]["model"] == "local:4b"


def test_a_model_turned_off_cannot_be_used_even_as_default(app: App) -> None:
    ollama = app.add("ollama")
    app.connect(ollama)
    app.call("PUT", "/default-model", {"provider_id": ollama, "model": "local:4b"})
    off = {"model": "local:4b", "enabled": False}
    models = app.call("PUT", f"/providers/{ollama}/models", off)
    assert app.problems(models)["Ollama local:4b"] == "model-off"
    assert app.call("POST", "/try", expect=409) == {"detail": "model-off"}
    # Asking for the list again must not turn it back on.
    app.connect(ollama)
    assert app.call("POST", "/try", expect=409) == {"detail": "model-off"}
    app.call("PUT", f"/providers/{ollama}/models", {**off, "enabled": True})
    assert app.call("POST", "/try")["answer"] == ANSWER


def test_every_switch_and_failure_blocks_the_whole_provider(app: App) -> None:
    openai = app.add("openai")
    assert app.one(app.call("GET", "/models"), openai)["problem"] == "key-missing"
    ollama = app.add("ollama")
    assert app.one(app.call("GET", "/models"), ollama)["stale"] is True
    assert app.connect(ollama)["stale"] is False

    app.call("PATCH", f"/providers/{ollama}", {"enabled": False})
    seen = app.one(app.call("GET", "/models"), ollama)
    assert (seen["problem"], seen["stale"]) == ("provider-off", False)
    assert {m["problem"] for m in seen["models"]} == {"provider-off"}

    app.call("PATCH", "", {"enabled": False})
    models = app.call("GET", "/models")
    assert {p["problem"] for p in models["providers"]} == {"ai-off"}
    assert models["prices_stale"] is False
    assert app.call("POST", "/prices", expect=409) == {"detail": "ai-off"}
    # Turning everything on again leaves no trace of the switches.
    app.connect(ollama)
    app.call("PATCH", "", {"enabled": True})
    app.call("PATCH", f"/providers/{ollama}", {"enabled": True})
    assert app.one(app.call("GET", "/models"), ollama)["problem"] is None


def test_a_new_key_or_address_forgets_what_was_listed(app: App) -> None:
    custom = app.add("custom", f"{app.fake_url}/custom", GOOD_KEY)
    assert app.connect(custom)["models"]
    app.call("PUT", f"/providers/{custom}/key", {"key": SECRET})
    assert app.one(app.call("GET", "/models"), custom)["models"] == []
    assert app.connect(custom)["models"]
    app.call("PATCH", f"/providers/{custom}", {"base_url": f"{app.fake_url}/other"})
    assert app.one(app.call("GET", "/models"), custom)["models"] == []


def test_the_users_own_provider_has_the_name_they_gave_it(app: App) -> None:
    body = {"catalog": "custom", "name": " Máy của tôi ", "base_url": f"{app.fake_url}/custom"}
    added = app.call("POST", "/providers", body)["providers"][0]
    assert added["name"] == "Máy của tôi"
    renamed = app.call("PATCH", f"/providers/{added['id']}", {"name": "Tên mới"})
    assert renamed["providers"][0]["name"] == "Tên mới"
    app.call("PATCH", f"/providers/{added['id']}", {"free": True})
    app.call("PUT", f"/providers/{added['id']}/key", {"key": GOOD_KEY})
    app.call("PATCH", f"/providers/{added['id']}", {"free": True})
    app.call("POST", "/try", {"provider_id": added["id"], "model": "demo-model"})
    app.call("DELETE", f"/providers/{added['id']}")
    # The usage page still says who was asked.
    assert app.call("GET", "/usage")["lines"][0]["provider_name"] == "Tên mới"
    app.call("POST", "/providers", {"catalog": "unheard-of"}, expect=404)
