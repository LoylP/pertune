"""Print the OpenAPI schema without starting a server."""

import json
from pathlib import Path

from pertune.api.app import create_app
from pertune.api.session import Session

if __name__ == "__main__":
    print(json.dumps(create_app(Path(), Session()).openapi(), indent=2))
