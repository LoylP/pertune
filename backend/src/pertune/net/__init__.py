"""The rules for connecting to the Internet. Imports nothing else from Pertune."""

from pertune.net.address import (
    CheckedNetwork,
    absolute,
    article_link,
    clean_address,
    is_public,
    site_address,
)
from pertune.net.errors import Fault, NetError
from pertune.net.http import Response, fetch, send

__all__ = [
    "CheckedNetwork",
    "Fault",
    "NetError",
    "Response",
    "absolute",
    "article_link",
    "clean_address",
    "fetch",
    "is_public",
    "send",
    "site_address",
]
