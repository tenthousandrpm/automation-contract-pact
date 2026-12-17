"""Replays the published Contract against the running Provider, and publishes the result.

The broker receives the true result. The gate then decides whether this step passes.
"""

import contextlib
import os
import sys
import traceback
from urllib.parse import urlsplit

import django
from pact import Verifier

from verification.gate import judge
from verification.known_mismatches import KNOWN_MISMATCHES

# The names that consumer-tests/contract.ts records in the Contract.
CONSUMER = "realworld-react-fsd"
PROVIDER = "realworld-django-ninja"


def main() -> None:
    django.setup()
    # Imports the Provider's models, which only load after Django's setup.
    from verification.provider_states import set_up

    def set_up_or_abort(state: str) -> None:
        # Pact would retry a failed setup for two minutes, then publish it as a failure of the
        # Provider. This runs in one of Pact's threads, where only `os._exit` ends the process.
        try:
            set_up(state)
        except Exception:
            traceback.print_exc()
            print(f"Could not set up the Provider State {state!r}.", file=sys.stderr, flush=True)
            os._exit(2)

    broker_url = os.environ["BROKER_URL"]
    provider_url = os.environ["PROVIDER_URL"]
    consumer_version = os.environ["CONSUMER_VERSION"]

    verifier = (
        Verifier(PROVIDER, host=urlsplit(provider_url).hostname)
        .add_transport(url=provider_url)
        .state_handler(set_up_or_abort)
        # The Contract of exactly this Consumer version. The broker's "latest" is the version it
        # saw last, which is another one after going back to an older commit.
        .add_source(
            f"{broker_url}/pacts/provider/{PROVIDER}/consumer/{CONSUMER}/version/{consumer_version}"
        )
        .set_publish_options(os.environ["PROVIDER_VERSION"])
    )
    # It raises the same error for every kind of failure. The results tell them apart.
    with contextlib.suppress(RuntimeError):
        verifier.verify()

    verdict = judge(verifier.results, KNOWN_MISMATCHES)
    print(f"Gate: {'passed' if verdict.passes else 'failed'}")
    for reason in verdict.reasons:
        print(f"- {reason}")
    sys.exit(0 if verdict.passes else 1)


if __name__ == "__main__":
    main()
