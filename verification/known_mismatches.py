"""The Interactions that are expected to fail, each with the issue that reports the Mismatch.

Several Interactions can have the same issue. An entry is removed once its Interaction passes.
"""

from verification.gate import Interaction, KnownMismatch

KNOWN_MISMATCHES = [
    KnownMismatch(
        Interaction(
            "a request to update the user without a new password",
            "a logged-in user with only the required data",
        ),
        issue=14,
    ),
    KnownMismatch(
        Interaction(
            "a request to update the user without a new password",
            "a logged-in user with every optional value",
        ),
        issue=14,
    ),
    KnownMismatch(
        Interaction(
            "a request to list the comments",
            "a comment with only the required data",
        ),
        issue=22,
    ),
    KnownMismatch(
        Interaction(
            "a request to create a comment",
            "a logged-in author of an article with only the required data",
        ),
        issue=22,
    ),
]
