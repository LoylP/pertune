import asyncio
from importlib.metadata import version

import httpx
import pytest

from pertune.api.app import create_app
from pertune.api.guard import SECURITY_HEADERS, LocalOnlyGuard

PORT = 4747


def get(path: str, headers: dict[str, str] | None = None) -> httpx.Response:
    app = create_app()

    def crash() -> None:
        raise RuntimeError("boom")

    app.add_api_route("/crash", crash)
    transport = httpx.ASGITransport(LocalOnlyGuard(app, PORT), raise_app_exceptions=False)

    async def send() -> httpx.Response:
        async with httpx.AsyncClient(
            transport=transport, base_url=f"http://127.0.0.1:{PORT}"
        ) as client:
            return await client.get(path, headers=headers)

    return asyncio.run(send())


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
