"""Print the OpenAPI schema without starting a server."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from pertune.api.app import create_app
from pertune.api.session import Session
from pertune.llm import KeyStore
from pertune.store import Database

if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        app = create_app(Database(Path(folder)), KeyStore(None), Session())
    print(json.dumps(app.openapi(), indent=2))
