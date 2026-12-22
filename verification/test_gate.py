"""Tests the gate on made-up results, in the shape `pact-python` gives real ones."""

from typing import Any

from verification.gate import Interaction, KnownMismatch, judge

STATE = "an article exists"
LIST_ARTICLES_IS_KNOWN = KnownMismatch(Interaction("list articles", STATE), issue=7)


def passing(description: str) -> dict[str, Any]:
    return {"description": description, "providerStates": [STATE], "result": "OK"}


def failing(description: str) -> dict[str, Any]:
    mismatch = {
        "type": "mismatches",
        "mismatches": [{"type": "StatusMismatch", "expected": 200, "actual": 404}],
    }
    return passing(description) | {"result": "Error", "mismatch": mismatch}


def results(*interactions: dict[str, Any]) -> dict[str, Any]:
    errors = [
        {
            "interaction": f"Given {i['providerStates'][0]} - {i['description']}",
            "mismatch": i["mismatch"],
        }
        for i in interactions
        if "mismatch" in i
    ]
    return {"result": not errors, "errors": errors, "interactionResults": list(interactions)}


def test_fails_on_a_mismatch_that_is_not_listed() -> None:
    verdict = judge(results(passing("get an article"), failing("list articles")), [])

    assert not verdict.passes
    assert verdict.verified
    assert len(verdict.findings) == 1
    assert "list articles" in verdict.findings[0]
    assert STATE in verdict.findings[0]


def test_fails_when_only_one_of_two_results_for_the_same_interaction_fails() -> None:
    assert not judge(results(failing("list articles"), passing("list articles")), []).passes


def test_passes_when_every_interaction_passes() -> None:
    assert judge(results(passing("get an article")), []).passes


def test_passes_when_the_only_failures_are_listed() -> None:
    verdict = judge(
        results(passing("get an article"), failing("list articles")),
        [LIST_ARTICLES_IS_KNOWN],
    )

    assert verdict.passes
    assert len(verdict.findings) == 1
    assert "list articles" in verdict.findings[0]
    assert "issues/7" in verdict.findings[0]


def test_fails_on_an_unlisted_mismatch_next_to_a_listed_one() -> None:
    verdict = judge(
        results(failing("list articles"), failing("get an article")),
        [LIST_ARTICLES_IS_KNOWN],
    )

    assert not verdict.passes


def test_tells_interactions_with_the_same_description_apart_by_their_provider_state() -> None:
    verdict = judge(
        results(passing("list articles"), failing("list articles") | {"providerStates": ["other"]}),
        [KnownMismatch(Interaction("list articles", "other"), issue=7)],
    )

    assert verdict.passes


def test_accepts_several_interactions_with_the_same_issue() -> None:
    verdict = judge(
        results(failing("get an article"), failing("list articles")),
        [
            KnownMismatch(Interaction("get an article", STATE), issue=7),
            LIST_ARTICLES_IS_KNOWN,
        ],
    )

    assert verdict.passes
    assert len(verdict.findings) == 2


def test_fails_when_a_listed_interaction_passes() -> None:
    verdict = judge(
        results(passing("list articles")),
        [LIST_ARTICLES_IS_KNOWN],
    )

    assert not verdict.passes
    assert "list articles" in verdict.findings[0]
    assert "issues/7" in verdict.findings[0]
    assert "Remove" in verdict.findings[0]


def test_fails_when_a_listed_interaction_is_not_in_the_contract() -> None:
    verdict = judge(
        results(passing("get an article")),
        [LIST_ARTICLES_IS_KNOWN],
    )

    assert not verdict.passes
    assert "list articles" in verdict.findings[0]
    assert "not in the Contract" in verdict.findings[0]


def test_never_takes_an_unanswered_request_for_a_known_mismatch() -> None:
    no_answer = failing("list articles") | {
        "mismatch": {"type": "error", "message": "error sending request for url"}
    }

    verdict = judge(
        results(no_answer),
        [LIST_ARTICLES_IS_KNOWN],
    )

    assert not verdict.passes
    assert not verdict.verified
    assert len(verdict.findings) == 1
    assert "list articles" in verdict.findings[0]
    assert "error sending request for url" in verdict.findings[0]
    assert "issues/7" in verdict.findings[0]
    assert "Mismatch" not in verdict.findings[0]


def test_fails_when_the_contract_could_not_be_loaded() -> None:
    error = {"type": "error", "message": "404 Not Found"}
    not_loaded = {
        "result": False,
        "errors": [{"interaction": "Failed to load pact", "mismatch": error}],
        "interactionResults": [],
    }

    verdict = judge(not_loaded, [LIST_ARTICLES_IS_KNOWN])

    assert not verdict.passes
    assert not verdict.verified
    assert len(verdict.findings) == 1
    assert "404 Not Found" in verdict.findings[0]


# Pact calls this a success.
def test_fails_when_the_contract_has_no_interactions() -> None:
    assert not judge(results(), []).passes
