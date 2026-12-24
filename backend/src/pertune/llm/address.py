"""Addresses of providers, with the reasons the gateway uses."""

from pertune import net
from pertune.llm.errors import LlmError, Reason


def clean_address(address: str, *, only_this_machine: bool = False) -> str:
    """Check an address typed by the user and return its normal form."""
    try:
        return net.clean_address(address, only_this_machine=only_this_machine)
    except net.NetError:
        raise LlmError(Reason.ADDRESS_REFUSED) from None
