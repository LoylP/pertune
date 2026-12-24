"""Started by Claude: python -m pertune.mcp <public copy> | --demo"""

import sys
from pathlib import Path

from pertune.mcp.data import Demo, PublicFile
from pertune.mcp.server import create_server


def main() -> None:
    arguments = sys.argv[1:]
    if len(arguments) != 1 or (arguments[0].startswith("-") and arguments[0] != "--demo"):
        sys.exit("Cách dùng: python -m pertune.mcp <đường dẫn public.db> hoặc --demo")
    library = Demo() if arguments[0] == "--demo" else PublicFile(Path(arguments[0]))
    create_server(library).run("stdio")


if __name__ == "__main__":
    main()
