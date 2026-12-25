"""Prove that the module boundaries in pyproject.toml really catch violations."""

import os
import pkgutil
import shutil
import subprocess
import sys
import tomllib
from collections.abc import Iterable
from pathlib import Path
from typing import Any

import grimp
import pytest

BACKEND = Path(__file__).parents[1]
PACKAGE = BACKEND / "src" / "pertune"
CONTRACTS: list[dict[str, Any]] = tomllib.loads((BACKEND / "pyproject.toml").read_text())["tool"][
    "importlinter"
]["contracts"]

# Third-party packages that modules holding private data may use.
PRIVATE_MODULES = (
    "store", "learn", "tasks", "capture", "plan", "assist", "runs", "cards.rank",
)  # fmt: skip
PRIVATE_ALLOWED_PACKAGES = {"pydantic"}

# (contract that must break, {module: line added to it})
VIOLATIONS: list[tuple[str, dict[str, str]]] = [
    ("private-data-has-no-network", {"learn": "import httpx"}),
    ("private-data-has-no-network", {"store": "import urllib.request"}),
    ("private-data-has-no-network", {"tasks": "import subprocess"}),
    ("private-data-has-no-network", {"learn": "import pertune.handoff"}),
    ("network-has-no-private-data", {"collect": "import pertune.store"}),
    ("network-has-no-private-data", {"handoff": "import pertune.tasks"}),
    # Indirect: llm -> cards -> store
    (
        "network-has-no-private-data",
        {"llm": "import pertune.cards", "cards": "import pertune.store"},
    ),
    ("assist-sends-nothing", {"assist": "import pertune.llm"}),
    ("assist-sends-nothing", {"assist": "import pertune.store"}),
    ("assist-sends-nothing", {"runs": "import subprocess"}),
    ("work-starts-no-programs", {"api/assistant": "import subprocess"}),
    ("work-starts-no-programs", {"api/notes": "import subprocess"}),
    ("research-knows-no-work", {"api/research": "import pertune.tasks"}),
    ("research-knows-no-work", {"api/research": "from pertune.assist import solve"}),
    ("news-knows-no-tasks", {"api/fields": "import pertune.assist"}),
    ("rules-are-pure", {"plan": "import pertune.store"}),
    ("rules-are-pure", {"capture": "import httpx"}),
    ("rules-are-pure", {"plan": "import subprocess"}),
    ("news-knows-no-tasks", {"api/pipelines": "from pertune.store.tasks import TaskStore"}),
    ("news-knows-no-tasks", {"api/news": "import pertune.api.tasks"}),
    ("private-data-has-no-network", {"tasks": "import pertune.llm"}),
    ("ranking-has-no-llm", {"cards/rank": "import pertune.llm"}),
    ("mcp-stands-alone", {"mcp": "import pertune.store"}),
    ("fields-have-no-network-and-no-store", {"fields": "import pertune.llm"}),
    ("fields-have-no-network-and-no-store", {"fields": "import pertune.store"}),
    ("fields-have-no-network-and-no-store", {"fields": "import httpx"}),
    ("field-work-knows-no-profile", {"api/fields": "from pertune.store.cards import CardStore"}),
    ("mcp-opens-no-connections", {"mcp": "import httpx2"}),
    ("mcp-opens-no-connections", {"mcp": "import subprocess"}),
    ("labels-stay-neutral", {"labels": "import pertune.store"}),
    ("only-llm-reads-keys", {"collect": "import keyring"}),
    ("only-llm-reads-keys", {"api": "import keyring"}),
    ("nothing-imports-api", {"collect": "import pertune.api"}),
    ("api-makes-no-internet-calls", {"api": "import httpx"}),
    ("api-makes-no-internet-calls", {"api": "import pertune.net"}),
    ("private-data-has-no-network", {"store": "import pertune.net"}),
    # Indirect: store -> cards -> net
    (
        "private-data-has-no-network",
        {"store": "import pertune.cards", "cards": "import pertune.net"},
    ),
    ("net-stays-neutral", {"net": "import pertune.labels"}),
    ("collect-connects-through-net", {"collect": "import httpcore"}),
    ("collect-connects-through-net", {"collect": "import urllib.request"}),
]


def run_linter(root: Path) -> subprocess.CompletedProcess[str]:
    linter = Path(sys.executable).parent / "lint-imports"
    return subprocess.run(
        [str(linter), "--config", "pyproject.toml", "--no-cache"],
        cwd=root,
        env={**os.environ, "PYTHONPATH": str(root / "src"), "NO_COLOR": "1", "COLUMNS": "200"},
        capture_output=True,
        text=True,
        check=False,
    )


def undeclared_modules(package: Path) -> set[str]:
    declared = {name for contract in CONTRACTS for name in contract["source_modules"]}
    present = {f"pertune.{module.name}" for module in pkgutil.iter_modules([str(package)])}
    return present - declared


def unapproved_packages(imported: Iterable[str]) -> set[str]:
    top_level = {name.split(".")[0] for name in imported}
    return top_level - sys.stdlib_module_names - PRIVATE_ALLOWED_PACKAGES - {"pertune"}


@pytest.fixture
def copy(tmp_path: Path) -> Path:
    shutil.copytree(PACKAGE, tmp_path / "src" / "pertune")
    shutil.copy(BACKEND / "pyproject.toml", tmp_path)
    return tmp_path


def test_current_code_respects_every_boundary(copy: Path) -> None:
    result = run_linter(copy)
    assert result.returncode == 0, result.stdout + result.stderr


@pytest.mark.parametrize(
    ("contract", "edits"), VIOLATIONS, ids=[f"{c}:{'+'.join(e)}" for c, e in VIOLATIONS]
)
def test_violation_is_caught(copy: Path, contract: str, edits: dict[str, str]) -> None:
    for module, line in edits.items():
        path = copy / "src" / "pertune" / module
        with (path / "__init__.py" if path.is_dir() else path.with_suffix(".py")).open("a") as file:
            file.write(f"\n{line}\n")

    result = run_linter(copy)

    assert result.returncode != 0
    assert f"{contract} BROKEN" in result.stdout, result.stdout + result.stderr
    for module in edits:
        assert f"pertune.{module.replace('/', '.')}" in result.stdout


def test_every_contract_has_a_violation_case() -> None:
    assert {c["name"] for c in CONTRACTS} == {name for name, _ in VIOLATIONS}


def test_every_module_is_declared() -> None:
    assert undeclared_modules(PACKAGE) == set()


def test_new_undeclared_module_is_reported(copy: Path) -> None:
    (copy / "src" / "pertune" / "surprise.py").write_text("")
    assert undeclared_modules(copy / "src" / "pertune") == {"pertune.surprise"}


def test_private_modules_use_only_approved_packages() -> None:
    graph = grimp.build_graph("pertune", include_external_packages=True, cache_dir=None)
    imported: set[str] = set()
    for name in PRIVATE_MODULES:
        root = f"pertune.{name}"
        for module in {root} | graph.find_descendants(root):
            imported |= graph.find_modules_directly_imported_by(module)
    assert unapproved_packages(imported) == set()


def test_unknown_package_is_reported() -> None:
    assert unapproved_packages({"json", "pydantic", "pertune.store", "some_sdk"}) == {"some_sdk"}
