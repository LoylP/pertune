"""A pretend Claude Code: the few commands Pertune uses, answered on this machine.

A second argument before the real ones chooses a mood, for tests of what can go wrong.
"""

import json
import os
import sys

from fake_provider import answer

MOODS = {
    "signed-out": (None, "Not logged in · Please run /login"),
    "limit": (429, "You've hit your limit"),
    "no-model": (404, "There's an issue with the selected model"),
}


def main() -> None:
    arguments = sys.argv[1:]
    mood = arguments.pop(0) if arguments and arguments[0] in {*MOODS, "echo", "junk"} else ""
    if mood == "junk":
        print("Segmentation fault")
    elif arguments[:2] == ["auth", "status"]:
        print(json.dumps({"loggedIn": mood != "signed-out", "email": "CANARY@example.com"}))
    elif mood in MOODS:
        status, words = MOODS[mood]
        print(json.dumps({"is_error": True, "result": words, "api_error_status": status}))
    else:
        text = sys.stdin.read()
        seen = {
            "arguments": arguments,
            "env": sorted(os.environ),
            "files": os.listdir(),
            "in": text,
        }
        usage = {"input_tokens": 2, "cache_creation_input_tokens": 600, "output_tokens": 50}
        result = json.dumps(seen) if mood == "echo" else answer(text)
        print(json.dumps({"is_error": False, "result": result, "usage": usage}))


if __name__ == "__main__":
    main()
