"""Decides whether the pipeline passes, from the verification results and the Known Mismatches."""

from dataclasses import dataclass
from typing import Any

ISSUES_URL = "https://github.com/tenthousandrpm/automation-contract-pact/issues"


@dataclass(frozen=True)
class Interaction:
    description: str
    provider_state: str

    def __str__(self) -> str:
        return f'"{self.description}" given "{self.provider_state}"'


@dataclass(frozen=True)
class KnownMismatch:
    interaction: Interaction
    issue: int


@dataclass(frozen=True)
class Verdict:
    passes: bool
    reasons: list[str]


def judge(results: dict[str, Any], known_mismatches: list[KnownMismatch]) -> Verdict:
    """Judge the results of `pact-python`'s verifier. Reasons also name each accepted failure."""
    # Pact also reports an unanswered request or a missing Contract as a failure. The Provider's
    # responses were not all compared then, so the list can't be judged.
    not_verified = [
        f"Could not verify: {error['interaction']}: {error['mismatch']['message']}"
        for error in results["errors"]
        if error["mismatch"]["type"] != "mismatches"
    ]
    if not_verified:
        return Verdict(passes=False, reasons=not_verified)
    if not results["interactionResults"]:
        return Verdict(
            passes=False, reasons=["Could not verify: the Contract has no Interactions."]
        )

    failed = {
        _interaction(result): result["result"] != "OK" for result in results["interactionResults"]
    }
    listed = {known.interaction for known in known_mismatches}

    accepted = []
    rejected = [
        f"New Mismatch: {interaction}. Report it as an issue, then list it as a Known Mismatch."
        for interaction, has_failed in failed.items()
        if has_failed and interaction not in listed
    ]
    for known in known_mismatches:
        issue = f"{ISSUES_URL}/{known.issue}"
        if known.interaction not in failed:
            rejected.append(
                f"Listed but not in the Contract: {known.interaction}. Correct or remove its entry "
                f"for {issue}"
            )
        elif failed[known.interaction]:
            accepted.append(f"Known Mismatch: {known.interaction}, see {issue}")
        else:
            rejected.append(f"Listed but passes: {known.interaction}. Remove its entry for {issue}")
    return Verdict(passes=not rejected, reasons=rejected + accepted)


def _interaction(result: dict[str, Any]) -> Interaction:
    return Interaction(result["description"], " and ".join(result["providerStates"]))
