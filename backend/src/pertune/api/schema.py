"""Print the OpenAPI schema without starting a server."""

import json

from pertune.api.app import create_app

if __name__ == "__main__":
    print(json.dumps(create_app().openapi(), indent=2))
