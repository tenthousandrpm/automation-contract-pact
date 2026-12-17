"""The Interactions that are expected to fail, each with the issue that reports the Mismatch.

Several Interactions can have the same issue. An entry is removed once its Interaction passes:

    KnownMismatch(Interaction("a request to ...", "the Provider State"), issue=123),
"""

from verification.gate import KnownMismatch

KNOWN_MISMATCHES: list[KnownMismatch] = []
