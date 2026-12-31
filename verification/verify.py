"""Replays the published Contract against the running Provider, and publishes the result.

The broker receives the true result. The gate then decides whether this step passes. With `GATE=off`
it passes once there is a result, whatever that is: `make can-i-deploy` leaves the answer to Pact.
"""

import contextlib
import json
import os
import sys
import traceback
from typing import TYPE_CHECKING, Any
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

import django
from pact import Verifier

from verification.gate import judge
from verification.known_mismatches import KNOWN_MISMATCHES

if TYPE_CHECKING:
    from verification.provider_states import RequestValues

# The names that consumer-tests/contract.ts records in the Contract.
CONSUMER = "realworld-react-fsd"
PROVIDER = "realworld-django-ninja"


def main() -> None:
    django.setup()
    # Imports the Provider's models, which only load after Django's setup.
    from verification.provider_states import set_up

    def set_up_or_abort(state: str) -> "RequestValues | None":
        # Pact would retry a failed setup for two minutes, then publish it as a failure of the
        # Provider. This runs in one of Pact's threads, where only `os._exit` ends the process.
        try:
            return set_up(state)
        except Exception:
            traceback.print_exc()
            print(f"Could not set up the Provider State {state!r}.", file=sys.stderr, flush=True)
            os._exit(2)

    broker_url = os.environ["BROKER_URL"]
    provider_url = os.environ["PROVIDER_URL"]
    # The Contract of exactly this Consumer version. The broker's "latest" is the version it saw
    # last, which is another one after going back to an older commit.
    contract_url = (
        f"{broker_url}/pacts/provider/{PROVIDER}/consumer/{CONSUMER}"
        f"/version/{os.environ['CONSUMER_VERSION']}"
    )

    verifier = (
        Verifier(PROVIDER, host=urlsplit(provider_url).hostname)
        .add_transport(url=provider_url)
        .state_handler(set_up_or_abort)
        .add_source(contract_url)
        .set_publish_options(os.environ["PROVIDER_VERSION"])
    )
    previous_result = latest_result(contract_url)
    # It raises the same error for every kind of failure. The results tell them apart.
    with contextlib.suppress(RuntimeError):
        verifier.verify()

    verdict = judge(verifier.results, KNOWN_MISMATCHES)
    if os.environ["GATE"] == "off" and verdict.verified:
        print("Gate: off")
    else:
        print(f"Gate: {'passed' if verdict.passes else 'failed'}")
        for finding in verdict.findings:
            print(f"- {finding}")
        if not verdict.passes:
            sys.exit(1)
    # Pact prints a refused result, but doesn't report it as a failure.
    if latest_result(contract_url) == previous_result:
        sys.exit("The verification result did not reach the broker.")


def latest_result(contract_url: str) -> str | None:
    """Return the address of the Contract's latest result in the broker, if there is one."""
    try:
        contract = get_json(contract_url)
        result = get_json(contract["_links"]["pb:latest-verification-results"]["href"])
    except HTTPError as error:
        if error.code == 404:
            return None
        raise
    address: str = result["_links"]["self"]["href"]
    return address


def get_json(url: str) -> Any:
    with urlopen(Request(url, headers={"Accept": "application/hal+json"})) as response:
        return json.load(response)


if __name__ == "__main__":
    main()
