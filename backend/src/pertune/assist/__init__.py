"""Writes the letters that ask an AI for something, and checks every line of the answers.

Rules only. It never sends anything, and it reads nothing by itself: whoever calls it hands over
what the user chose, and shows the letter to the user before it goes.
"""

from pertune.assist.lines import Letter, Lines

__all__ = ["Letter", "Lines"]
