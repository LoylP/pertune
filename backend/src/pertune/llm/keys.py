"""API keys, kept only in the operating system's key store."""

import sys

from keyring.backend import KeyringBackend
from keyring.errors import KeyringError

from pertune.llm.errors import LlmError, Reason
from pertune.llm.providers import Provider

SERVICE = "pertune"


def system_backend() -> KeyringBackend | None:
    """Only Keychain or Secret Service. Never let keyring pick, it may pick a plain file."""
    if sys.platform == "darwin":
        from keyring.backends.macOS import Keyring
    elif sys.platform == "linux":
        from keyring.backends.SecretService import Keyring
    else:
        return None
    try:
        _ = Keyring.priority  # raises when the store cannot be used here
        return Keyring()
    except Exception:  # each backend signals this in its own way
        return None


class KeyStore:
    """Each key belongs to one provider at one address, so it cannot be sent elsewhere."""

    def __init__(self, backend: KeyringBackend | None) -> None:
        self._backend = backend

    @property
    def available(self) -> bool:
        return self._backend is not None

    def save(self, provider: Provider, key: str) -> None:
        try:
            backend = self._required()
            backend.set_password(  # pyright: ignore[reportUnknownMemberType]
                SERVICE, _account(provider), key
            )
        except KeyringError:
            raise LlmError(Reason.KEY_STORE_UNAVAILABLE) from None

    def read(self, provider: Provider) -> str:
        try:
            key = self._required().get_password(SERVICE, _account(provider))
        except KeyringError:
            raise LlmError(Reason.KEY_STORE_UNAVAILABLE) from None
        if not key:
            raise LlmError(Reason.KEY_MISSING)
        return key

    def delete(self, provider: Provider) -> None:
        try:
            backend = self._required()
            if backend.get_password(SERVICE, _account(provider)) is not None:
                backend.delete_password(SERVICE, _account(provider))
        except KeyringError:
            raise LlmError(Reason.KEY_STORE_UNAVAILABLE) from None

    def _required(self) -> KeyringBackend:
        if self._backend is None:
            raise LlmError(Reason.KEY_STORE_UNAVAILABLE)
        return self._backend


def _account(provider: Provider) -> str:
    return f"{provider.id} {provider.base_url}"
