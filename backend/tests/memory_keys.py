from keyring.backend import KeyringBackend
from keyring.errors import PasswordDeleteError


class MemoryKeys(KeyringBackend):
    """Keeps keys in memory, so tests never touch the real key store."""

    priority = 1  # pyright: ignore[reportAssignmentType, reportIncompatibleMethodOverride]

    def __init__(self) -> None:
        self.saved: dict[tuple[str, str], str] = {}

    def set_password(self, service: str, username: str, password: str) -> None:
        self.saved[service, username] = password

    def get_password(self, service: str, username: str) -> str | None:
        return self.saved.get((service, username))

    def delete_password(self, service: str, username: str) -> None:
        if (service, username) not in self.saved:
            raise PasswordDeleteError
        del self.saved[service, username]
