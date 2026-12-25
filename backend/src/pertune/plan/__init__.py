"""Finds time for tasks. Rules only: the same data always gives the same answer.

Pure functions, without storage or network. Moments are minutes after midnight.
"""

from pertune.plan.day import Overload, free, overload
from pertune.plan.slots import (
    USUAL_MINUTES,
    Busy,
    Hours,
    Job,
    Reason,
    Slot,
    clash,
    parts,
    propose,
)

__all__ = [
    "USUAL_MINUTES",
    "Busy",
    "Hours",
    "Job",
    "Overload",
    "Reason",
    "Slot",
    "clash",
    "free",
    "overload",
    "parts",
    "propose",
]
