"""Real Pertune with pretend providers, news sites and keys. Used by browser and leak tests.

Prints the addresses of the pretend provider and sites, then behaves like the normal command.
"""

import os
import sys
import time
from dataclasses import replace
from datetime import datetime
from functools import partial
from pathlib import Path

from fake_provider import FakeProvider
from fake_site import FakeSite
from memory_keys import MemoryKeys

from pertune.api import main
from pertune.api.pipelines import Pipelines
from pertune.collect import PRESETS, Collector
from pertune.llm import CATALOG, ClaudeCode, gateway

PRESET_PATHS = {
    "openai": "/site/rss.xml",
    "simon-willison": "/site/atom.xml",
    "hacker-news": "/site/hackernews.json",
    "verge": "/crash",
}

if __name__ == "__main__":
    fake = FakeProvider()
    print(f"fake provider: {fake.url}", flush=True)
    for entry in list(CATALOG.values()):
        if entry.base_url:
            CATALOG[entry.id] = replace(entry, base_url=f"{fake.url}/{entry.id}")
    gateway.PRICES_URL = f"{fake.url}/prices/api.json"
    site = FakeSite()
    print(f"fake site: {site.url}", flush=True)
    for preset in PRESETS:
        preset.url = site.url + PRESET_PATHS.get(preset.id, f"/empty?{preset.id}")
    command = (sys.executable, str(Path(__file__).parent / "demo_worker.py"), site.url)
    main.Collector = lambda: Collector(command)
    main.system_backend = MemoryKeys
    # What a test writes into this file tells the pretend Claude Code how to behave.
    mode = Path(os.environ["PERTUNE_DATA_DIR"]) / "claude-mode"
    pretend = [sys.executable, str(Path(__file__).parent / "fake_claude.py"), str(mode)]
    main.ClaudeCode = partial(ClaudeCode, pretend)
    # A test of the calendar needs the same weekday and hour every time. The clock still runs.
    if now := os.environ.get("PERTUNE_DEMO_NOW"):
        ahead = datetime.fromisoformat(now).timestamp() - time.time()
        main.Pipelines = partial(Pipelines, clock=lambda: time.time() + ahead)
    if len(sys.argv) > 1:
        main.WEB_DIR = Path(sys.argv[1])
    main.main()
