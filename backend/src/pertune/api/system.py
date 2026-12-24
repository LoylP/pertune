"""What the operating system says about protecting data on disk."""

import subprocess
import sys
from enum import StrEnum


class DiskEncryption(StrEnum):
    ON = "on"
    OFF = "off"
    UNKNOWN = "unknown"


def disk_encryption() -> DiskEncryption:
    if sys.platform != "darwin":
        return DiskEncryption.UNKNOWN
    try:
        result = subprocess.run(
            ["/usr/bin/fdesetup", "status"], capture_output=True, text=True, timeout=5, check=False
        )
    except (OSError, subprocess.TimeoutExpired):
        return DiskEncryption.UNKNOWN
    return parse_filevault(result.stdout)


def parse_filevault(output: str) -> DiskEncryption:
    """Extra lines mean encryption is still in progress, so only a bare "On" is safe."""
    text = output.strip()
    if text == "FileVault is On.":
        return DiskEncryption.ON
    if text.startswith("FileVault is Off."):
        return DiskEncryption.OFF
    return DiskEncryption.UNKNOWN
