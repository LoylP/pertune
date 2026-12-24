import asyncio
import shutil
from importlib.metadata import version
from pathlib import Path
from tempfile import TemporaryDirectory, mkdtemp

import httpx
import pytest
from fastapi.routing import APIRoute

from pertune.api.app import create_app, protect
from pertune.api.guard import SECURITY_HEADERS
from pertune.api.pipelines import Pipelines
from pertune.api.session import HEADER, PUBLIC_API, Session
from pertune.api.system import parse_filevault
from pertune.llm import KeyStore
from pertune.store import Database

PORT = 4747


def crash() -> None:
    raise RuntimeError("boom")


def call(
    method: str,
    path: str,
    headers: dict[str, str] | None = None,
    session: Session | None = None,
    json: object = None,
) -> httpx.Response:
    session = session or Session()
    folder = Path(mkdtemp(prefix="pertune-test-"))
    app = create_app(Database(folder), KeyStore(None), session)
    app.add_api_route("/crash", crash)
    transport = httpx.ASGITransport(protect(app, session, PORT), raise_app_exceptions=False)

    async def send() -> httpx.Response:
        async with httpx.AsyncClient(
            transport=transport, base_url=f"http://127.0.0.1:{PORT}"
        ) as client:
            return await client.request(method, path, headers=headers, json=json)

    try:
        return asyncio.run(send())
    finally:
        shutil.rmtree(folder)


def call_app(
    database: Database, pipelines: Pipelines, method: str, path: str, json: object = None
) -> httpx.Response:
    """Call an app that keeps its data between calls, with a valid session."""
    session = Session()
    token = session.exchange(session.code)
    app = create_app(database, KeyStore(None), session, pipelines=pipelines)

    async def send() -> httpx.Response:
        transport = httpx.ASGITransport(protect(app, session, PORT))
        async with httpx.AsyncClient(
            transport=transport, base_url=f"http://127.0.0.1:{PORT}"
        ) as client:
            return await client.request(method, path, headers={HEADER: token or ""}, json=json)

    return asyncio.run(send())


def get(path: str, headers: dict[str, str] | None = None) -> httpx.Response:
    return call("GET", path, headers)


def test_status_reports_name_and_version() -> None:
    response = get("/api/status")
    assert response.status_code == 200
    assert response.json() == {"name": "Pertune", "version": version("pertune")}


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_automatic_docs_are_off(path: str) -> None:
    assert get(path).status_code == 404


@pytest.mark.parametrize(
    "headers",
    [
        {"Host": "evil.example"},
        {"Host": f"evil.example:{PORT}"},
        {"Host": "127.0.0.1"},
        {"Host": f"127.0.0.1:{PORT + 1}"},
        {"Host": f"127.0.0.1:{PORT}.evil.example"},
        {"Origin": "https://evil.example"},
        {"Origin": f"http://127.0.0.1:{PORT + 1}"},
        {"Origin": f"https://127.0.0.1:{PORT}"},
        {"Origin": "null"},
    ],
    ids=str,
)
def test_foreign_requests_are_rejected(headers: dict[str, str]) -> None:
    response = get("/api/status", headers=headers)
    assert response.status_code == 403
    assert "Pertune" not in response.text


@pytest.mark.parametrize("host", ["127.0.0.1", "localhost"])
def test_own_pages_are_accepted(host: str) -> None:
    headers = {"Host": f"{host}:{PORT}", "Origin": f"http://{host}:{PORT}"}
    assert get("/api/status", headers=headers).status_code == 200


@pytest.mark.parametrize(
    ("path", "headers", "expected"),
    [
        ("/api/status", {}, 200),
        ("/api/system", {}, 401),
        ("/missing", {}, 404),
        ("/crash", {}, 500),
        ("/api/status", {"Host": "evil.example"}, 403),
    ],
)
def test_every_response_has_security_headers(
    path: str, headers: dict[str, str], expected: int
) -> None:
    response = get(path, headers=headers)
    assert response.status_code == expected
    for name, value in SECURITY_HEADERS.items():
        assert response.headers[name] == value


def test_every_api_needs_a_session_unless_listed_as_public() -> None:
    with TemporaryDirectory() as folder:
        app = create_app(Database(Path(folder)), KeyStore(None), Session())
    app.add_api_route("/api/forgotten", crash, methods=["DELETE"])
    endpoints = {
        (method, route.path)
        for route in app.routes
        if isinstance(route, APIRoute)
        for method in route.methods or ()
    } | {
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        for method in methods
    }
    assert endpoints >= PUBLIC_API
    assert {("GET", "/api/system"), ("POST", "/api/ai/try")} <= endpoints
    for method, path in endpoints - PUBLIC_API:
        assert path.startswith("/api/")
        for headers in ({}, {HEADER: ""}, {HEADER: "wrong"}):
            response = call(method, path, headers)
            assert response.status_code == 401, (method, path)
            assert response.json() == {"detail": "no valid session"}


def test_launch_code_works_once_and_opens_the_api() -> None:
    session = Session()
    first = call("POST", "/api/session", session=session, json={"code": session.code})
    assert first.status_code == 200
    token = first.json()["token"]
    assert token != session.code

    system = call("GET", "/api/system", {HEADER: token}, session)
    assert system.status_code == 200
    assert "pertune-test-" in system.json()["data_dir"]
    assert call("GET", "/api/system", {HEADER: token}, Session()).status_code == 401

    again = call("POST", "/api/session", session=session, json={"code": session.code})
    assert again.status_code == 403
    assert "token" not in again.json()


def test_wrong_code_does_not_use_up_the_real_one() -> None:
    session = Session()
    wrong = call("POST", "/api/session", session=session, json={"code": "sai-mã"})
    assert wrong.status_code == 403
    assert session.exchange(session.code) is not None


def test_invalid_input_is_not_repeated_back() -> None:
    response = call("POST", "/api/session", json={"code": {"nested": "SECRET-VALUE"}})
    assert response.status_code == 422
    assert "SECRET-VALUE" not in response.text


@pytest.mark.parametrize(
    ("output", "expected"),
    [
        ("FileVault is On.\n", "on"),
        ("FileVault is Off.\n", "off"),
        ("FileVault is On.\nEncryption in progress: Percent completed = 12\n", "unknown"),
        ("", "unknown"),
    ],
)
def test_filevault_status_is_never_overstated(output: str, expected: str) -> None:
    assert parse_filevault(output) == expected
