"""Starts this version with a copy of the data and asks whether it is alive. Touches nothing."""

import json
import os
import signal
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from tempfile import TemporaryDirectory

from common import Stop, copy_database, data_dir, run

SECONDS = 60


def main() -> None:
    with TemporaryDirectory(prefix="pertune-trial-") as folder:
        database = data_dir() / "pertune.db"
        if database.is_file():
            copy_database(database, Path(folder) / "pertune.db")
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        app = subprocess.Popen(
            [str(Path(sys.executable).parent / "pertune")],
            env={
                **os.environ,
                "PERTUNE_DATA_DIR": folder,
                "PERTUNE_PORT": str(port),
                "PERTUNE_NO_BROWSER": "1",
                "PERTUNE_NO_AUTORUN": "1",
            },
            stdout=subprocess.DEVNULL,
        )
        try:
            if not _answers(app, port):
                raise Stop("Bản này không mở được.")
        finally:
            app.send_signal(signal.SIGINT)
            try:
                app.wait(15)
            except subprocess.TimeoutExpired:
                app.kill()
                app.wait()
    print("Mở thử được.")


def _answers(app: subprocess.Popen[bytes], port: int) -> bool:
    # Settings of a proxy must not get in the way of asking this machine.
    direct = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    until = time.monotonic() + SECONDS
    while time.monotonic() < until and app.poll() is None:
        try:
            with direct.open(f"http://127.0.0.1:{port}/api/status", timeout=2) as response:
                return json.load(response)["name"] == "Pertune"
        except OSError:
            time.sleep(0.2)
    return False


if __name__ == "__main__":
    run(main)
