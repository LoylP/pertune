from enum import StrEnum


class Fault(StrEnum):
    ADDRESS_REFUSED = "address-refused"
    UNREACHABLE = "unreachable"
    INTERRUPTED = "interrupted"
    TOO_BIG = "too-big"


class NetError(Exception):
    def __init__(self, fault: Fault) -> None:
        super().__init__(fault.value)
        self.fault = fault
