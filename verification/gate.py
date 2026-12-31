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

    @property
    def url(self) -> str:
        return f"{ISSUES_URL}/{self.issue}"


@dataclass(frozen=True)
class Verdict:
    passes: bool
    findings: list[str]
    # Whether every Interaction was compared with the Provider's response, whatever the outcome.
    verified: bool = True


def judge(results: dict[str, Any], known_mismatches: list[KnownMismatch]) -> Verdict:
    """Judge the results of `pact-python`'s verifier. Findings also name each accepted failure."""
    interaction_results = results["interactionResults"]
    if not interaction_results:
        errors = [error["mismatch"]["message"] for error in results["errors"]]
        # Pact calls an empty Contract a success.
        problems = errors or ["the Contract has no Interactions"]
        findings = [f"Could not verify: {problem}" for problem in problems]
        return Verdict(passes=False, findings=findings, verified=False)

    # Pact also reports a request that got no answer as a failed Interaction. Nothing was compared
    # then, so it says nothing about a Mismatch, and the list can't be judged.
    not_verified = [
        _not_verified(_interaction(result), result["mismatch"]["message"], known_mismatches)
        for result in interaction_results
        if result["result"] != "OK" and result["mismatch"]["type"] != "mismatches"
    ]
    if not_verified:
        return Verdict(passes=False, findings=not_verified, verified=False)

    in_contract = {_interaction(result) for result in interaction_results}
    failed = {_interaction(result) for result in interaction_results if result["result"] != "OK"}
    listed = {known.interaction for known in known_mismatches}

    accepted = []
    rejected = [
        f"New Mismatch: {interaction}. Report it as an issue, then list it as a Known Mismatch."
        for interaction in sorted(failed - listed, key=str)
    ]
    for known in known_mismatches:
        if known.interaction not in in_contract:
            rejected.append(
                f"Listed but not in the Contract: {known.interaction}. Correct or remove its entry "
                f"for {known.url}"
            )
        elif known.interaction in failed:
            accepted.append(f"Known Mismatch: {known.interaction}, see {known.url}")
        else:
            rejected.append(
                f"Listed but passes: {known.interaction}. Remove its entry for {known.url}"
            )
    return Verdict(passes=not rejected, findings=rejected + accepted)


def _interaction(result: dict[str, Any]) -> Interaction:
    return Interaction(result["description"], " and ".join(result["providerStates"]))


def _not_verified(
    interaction: Interaction, message: str, known_mismatches: list[KnownMismatch]
) -> str:
    urls = [known.url for known in known_mismatches if known.interaction == interaction]
    issues = f" (listed for {', '.join(urls)})" if urls else ""
    return f"Could not verify: {interaction}{issues}: {message}"
