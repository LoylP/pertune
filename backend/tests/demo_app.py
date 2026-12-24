"""Real Pertune with pretend providers and keys. Used by browser and leak tests.

Prints the pretend provider's address, then behaves like the normal command.
"""

import sys
from dataclasses import replace
from pathlib import Path

from fake_provider import FakeProvider
from memory_keys import MemoryKeys

from pertune.api import main
from pertune.llm import CATALOG, gateway

if __name__ == "__main__":
    fake = FakeProvider()
    print(f"fake provider: {fake.url}", flush=True)
    for entry in list(CATALOG.values()):
        if entry.base_url:
            CATALOG[entry.id] = replace(entry, base_url=f"{fake.url}/{entry.id}")
    gateway.PRICES_URL = f"{fake.url}/prices/api.json"
    main.system_backend = MemoryKeys
    if len(sys.argv) > 1:
        main.WEB_DIR = Path(sys.argv[1])
    main.main()
