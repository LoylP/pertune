"""Real Pertune with pretend providers and keys. Used by browser and leak tests.

Prints the pretend provider's address, then behaves like the normal command.
"""

import sys
from pathlib import Path

from fake_provider import FakeProvider
from memory_keys import MemoryKeys

from pertune.api import main
from pertune.llm import DEFAULT_ADDRESSES, ProviderKind

if __name__ == "__main__":
    fake = FakeProvider()
    print(f"fake provider: {fake.url}", flush=True)
    DEFAULT_ADDRESSES[ProviderKind.GEMINI] = f"{fake.url}/gemini"
    DEFAULT_ADDRESSES[ProviderKind.OPENROUTER] = f"{fake.url}/openrouter"
    DEFAULT_ADDRESSES[ProviderKind.OLLAMA] = f"{fake.url}/ollama"
    main.system_backend = MemoryKeys
    if len(sys.argv) > 1:
        main.WEB_DIR = Path(sys.argv[1])
    main.main()
