# automation-contract-pact

Contract tests between two real applications, built with [Pact](https://pact.io). They check whether the RealWorld React frontend (the Consumer) and the RealWorld Django API (the Provider) can work together, without running them together.

1. The Consumer's real API code runs against a mock Provider. This records the Contract: the requests it sends and the parts of each response it relies on.
2. The Contract is published to a Pact Broker.
3. The Contract's requests are sent to the real Provider, its responses are compared with the Contract, and the result is published to the broker.

So far the Contract covers listing the tags, registering, logging in, getting and updating the current user, getting, following and unfollowing a profile, reading articles (getting one, listing them and getting the feed), creating, updating, deleting, favoriting and unfavoriting an article, and listing, creating and deleting comments. It also covers two error responses: a rejected login token, which ends the session, and a validation error, which becomes readable messages.

## Set up

You need Git, Make, Docker with Compose, [Node.js](https://nodejs.org) 24 or later and [uv](https://docs.astral.sh/uv/).

```sh
make setup
```

## Run

```sh
make test
```

This runs every step. The Contract and its result can then be read in the broker, at <http://localhost:9292>. Set `BROKER_PORT` to use another port.

Each step also has its own command:

| Command             | What it does                                                        |
| ------------------- | ------------------------------------------------------------------- |
| `make consumer`     | Runs the Consumer's tests and records the Contract, without Docker  |
| `make publish`      | Publishes the recorded Contract to the broker                       |
| `make provider`     | Verifies the Provider against the published Contract                |
| `make can-i-deploy` | Shows whether either application could be released, described below |
| `make unit`         | Tests the gate, described below, without Docker                     |
| `make lint`         | Checks lint rules, formatting and types                             |
| `make down`         | Stops everything and deletes the broker's and the Provider's data   |

`make help` lists them all.

## Mismatches

A Mismatch is a difference between the Contract and what the Provider does. It is never fixed here, because both applications are only targets. Instead:

1. Report it with the Mismatch issue template.
2. List its Interactions with that issue in `verification/known_mismatches.py`.

A gate then decides whether `make provider` passes. It accepts the listed failures, and fails on any other Mismatch, on a listed Interaction that passes or isn't in the Contract, and when the Contract couldn't be verified. The broker receives the true result, whatever the gate decides.

## Could it be released?

On a pull request, CI also shows whether either application could be released on its own:

- the pull request's Consumer, next to the Provider pinned on `main`
- the pull request's Provider, next to the Consumer pinned on `main`

It records the versions on `main` as deployed in the broker's `production` environment, then asks Pact's `can-i-deploy`. Both answers are in the summary of the CI run. They never block the pull request, because Known Mismatches count as failures here and are never fixed ([ADR 0003](docs/adr/0003-known-mismatches-gate-ci-not-can-i-deploy.md)).

`make can-i-deploy` does the same locally, against `origin/main`. Set `MAIN` to compare with another commit.

## Where things are

- `consumer/` and `provider/` are the two applications, as submodules pinned to a commit. Their code is never changed here.
- `consumer-tests/` holds the Consumer's tests.
- `verification/` verifies the Provider, sets up its data, and holds the gate and its list of Known Mismatches.
- `scripts/can-i-deploy.sh` compares the pinned versions with the ones on `main`.
- `GLOSSARY.md` defines the terms used here, and `docs/adr/` records the main decisions.
