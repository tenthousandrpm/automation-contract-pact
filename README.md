# automation-contract-pact

[![Checks](https://github.com/tenthousandrpm/automation-contract-pact/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/tenthousandrpm/automation-contract-pact/actions/workflows/checks.yml?query=branch%3Amain)

Contract tests between two real applications, built with [Pact](https://pact.io). They check whether the [RealWorld React frontend](https://github.com/tenthousandrpm/realworld-react-fsd) (the Consumer) and the [RealWorld Django API](https://github.com/tenthousandrpm/realworld-django-ninja) (the Provider) can work together, without running them together.

## Results

**The Provider meets 42 of the Contract's 46 Interactions. The other 4 fail because of 2 Mismatches, and both affect ordinary users:**

| Mismatch                                                                                                                     | Effect on users                                                                                                                                                                                           | Interactions |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| [#14 Settings can't be saved without a new password](https://github.com/tenthousandrpm/automation-contract-pact/issues/14)   | Nobody can change their name, email, bio or picture without also entering a new password.                                                                                                                 | 2            |
| [#22 Comments by users without a picture are rejected](https://github.com/tenthousandrpm/automation-contract-pact/issues/22) | One comment by a user without a picture hides all of an article's comments, for every visitor. When such a user posts a comment, they see an error although it was saved, so trying again posts it twice. | 2            |

The Contract covers all 19 HTTP calls the Consumer can make, and the two error responses it handles specially. [Coverage](docs/coverage.md) lists them.

These results are for Consumer `c2aeb8a` and Provider `576276f`, the versions pinned here. Mismatches are reported and never fixed, because both applications are only targets.

## Why contract tests, next to API and UI tests

Each kind of test answers a different question about the same two applications:

| Tests                                                                                                        | Question                                     | What decides the answer        |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ------------------------------ |
| [automation-api-pytest](https://github.com/tenthousandrpm/automation-api-pytest)                             | Does the Provider follow the RealWorld API?  | RealWorld's Official Spec      |
| [automation-ui-playwright-typescript](https://github.com/tenthousandrpm/automation-ui-playwright-typescript) | Do the main user journeys work in a browser? | What the screen shows          |
| This project                                                                                                 | Can this Consumer work with this Provider?   | What the Consumer's code needs |

Neither of the other two suites reports the Mismatches above:

- **The API tests require the responses that the Consumer can't use.** They expect a `422` for an empty password, and `null` for a picture that isn't set. The Official Spec allows both, but the Consumer sends an empty password when it stays the same, and refuses a comment whose author's picture is `null`.
- **The UI tests happen to avoid both.** Their settings test always enters a password, and their setup gives both of its users a picture.

The contract tests found #14 because they record the request that the Consumer's settings form really sends. They found #22 by rule: a response with optional values is checked once when the Provider holds only the required data (the [Minimal State](GLOSSARY.md)), and once when every optional value is set (the Complete State).

Contract tests don't replace the others. They compare types and formats, not whether values are right. For example, [article lists ignore the login](https://github.com/tenthousandrpm/automation-contract-pact/issues/17), so they show a user's favorites as not favorited. No Interaction fails because of it, but [the API tests catch it](https://github.com/tenthousandrpm/automation-api-pytest/issues/48).

## How it works

1. The Consumer's real API code runs against a mock Provider. This records the Contract: the requests it sends and the parts of each response it relies on.
2. The Contract is published to a Pact Broker.
3. The Contract's requests are sent to the real Provider, its responses are compared with the Contract, and the result is published to the broker.
4. A gate compares the failures with the Known Mismatches, and decides whether the run passes.

The Consumer's needs decide what is correct, not the Official Spec ([ADR 0001](docs/adr/0001-the-consumers-needs-are-the-oracle.md)). The data for each Interaction is created through the Provider's own Django models ([ADR 0002](docs/adr/0002-set-up-provider-states-through-django.md)). The [glossary](GLOSSARY.md) defines the terms used here.

## Set up

You need Git, Make and Docker with Compose. On Windows, use [WSL](https://learn.microsoft.com/windows/wsl/install) for everything below.

```sh
git clone https://github.com/tenthousandrpm/automation-contract-pact.git
cd automation-contract-pact
```

`make test` and the other commands that need the two applications fetch them the first time.

Don't clone with `--recurse-submodules`: it also downloads the Provider's bundled frontends, which aren't needed.

## Run

```sh
make test
```

This runs every step in containers. It passes while the only failures are Known Mismatches, and its last lines name them. The Contract and its result can then be read in the broker, at <http://localhost:9292>. To use another port, set `BROKER_PORT`, as in `make test BROKER_PORT=9393`.

Each step also has its own command:

| Command             | What it does                                                                           |
| ------------------- | -------------------------------------------------------------------------------------- |
| `make consumer`     | Runs the Consumer's tests and records the Contract                                     |
| `make publish`      | Publishes the recorded Contract to the broker                                          |
| `make provider`     | Verifies the Provider against the published Contract                                   |
| `make can-i-deploy` | Shows whether either application could be released, [described below](#can-i-deploy)   |
| `make unit`         | Tests the gate, [described below](#known-mismatches)                                   |
| `make lint`         | Checks lint rules, formatting and types                                                |
| `make up`           | Starts the broker and the Provider. `make publish` and `make provider` do this already |
| `make down`         | Stops everything and deletes the broker's and the Provider's data                      |

`make help` lists them all.

## Develop

The commands above need nothing else installed. To run the tools directly, for example in an editor, you also need [Node.js](https://nodejs.org) 22.13 or later (but not 23 or 25) and [uv](https://docs.astral.sh/uv/):

```sh
nvm install
make setup
```

`nvm install` gets the right Node.js version, from `.nvmrc`. It needs [nvm](https://github.com/nvm-sh/nvm). Skip it if you already have a supported version.

Then `npx vitest run` runs the Consumer's tests, `uv run pytest` tests the gate, and `make format` fixes lint problems and formats the code.

## Known Mismatches

A Mismatch is a difference between the Contract and what the Provider does. Either side can be at fault. When one is found:

1. Report it with the [Mismatch issue template](https://github.com/tenthousandrpm/automation-contract-pact/issues/new?template=mismatch.yml). It is now a Known Mismatch.
2. List its Interactions with that issue in [`verification/known_mismatches.py`](verification/known_mismatches.py).

The Contract is never loosened to make a Mismatch pass. Instead, the gate decides whether `make provider`, and so CI, passes. It accepts the listed failures, and fails when:

- an Interaction fails that isn't listed
- a listed Interaction passes, so its entry must be removed
- a listed Interaction isn't in the Contract
- the Contract couldn't be verified

The broker receives the true result, whatever the gate decides.

## can-i-deploy

`can-i-deploy` is Pact's own check before a release: has this version been verified with the versions already in production? On a pull request, CI asks it about each application on its own:

- the pull request's Consumer, next to the Provider pinned on `main`
- the pull request's Provider, next to the Consumer pinned on `main`

It first records the versions on `main` as deployed in the broker's `production` environment. Both answers are in the summary of the CI run. **They are "no" for now, and never block the pull request**, because Known Mismatches count as failures here and are never fixed ([ADR 0003](docs/adr/0003-known-mismatches-gate-ci-not-can-i-deploy.md)).

`make can-i-deploy` does the same locally, against `origin/main`. To compare with another commit, set `MAIN`, as in `make can-i-deploy MAIN=HEAD~1`.

## Update a pinned version

`consumer/` and `provider/` are submodules, each pinned to a commit. To try another version, on a new branch, once a command such as `make test` has fetched them:

```sh
git -C provider fetch
git -C provider checkout <commit>
git add provider
make test
```

Use `consumer` instead of `provider` for the Consumer. If you [run the tools directly](#develop), also run `make setup` after `git add`: it installs the Consumer's libraries, and checks out the version that Git has staged.

After pulling a change to a pinned version, run `git submodule update consumer provider` to get it.

If the gate fails, it names each Interaction that needs [reporting or removing from the list](#known-mismatches). A new Consumer version can also need changes in `consumer-tests/`, and a new Provider version in `verification/provider_states.py`. Update the [results](#results) and [coverage](docs/coverage.md) if they changed, including the versions. Then open a pull request: CI runs the same steps, and `can-i-deploy` checks the new version against `main`.

For example, [this run](https://github.com/tenthousandrpm/automation-contract-pact/actions/runs/51070751539) pinned an older Provider that answers an expired login with a `500` instead of a `401`. The gate failed on that new Mismatch.

## How a real team's setup would differ

Everything is in one repository here, so that the whole workflow can be read and run in one place. In a real team:

| Here                                                                                       | In a real team                                                                                                  |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Both sides' tests live in this repository, next to pinned copies of the applications       | The Consumer's tests live in its repository, and the verification in the Provider's                             |
| The broker is temporary: each CI run starts an empty one, and `make down` deletes its data | One permanent broker is shared by both teams and keeps every version's results                                  |
| The Contract can change while the Consumer's version stays the same                        | The Contract belongs to one version of the Consumer, and the broker refuses to change it                        |
| One CI run does every step                                                                 | Each repository has its own pipeline, and a new Contract triggers the Provider's verification through a webhook |
| The versions on `main` stand in for the ones in production                                 | Each real deployment is recorded in the broker                                                                  |
| Mismatches stay open, and `can-i-deploy` only informs                                      | Mismatches are fixed, and `can-i-deploy` blocks the release                                                     |

## Where things are

- `consumer/` and `provider/` are the two applications. Their code is never changed here.
- `consumer-tests/` holds the Consumer's tests.
- `verification/` verifies the Provider, sets up its data, and holds the gate and its list of Known Mismatches.
- `tools/` holds the images for the Consumer's tests, the Pact commands and the checks.
- `scripts/can-i-deploy.sh` compares the pinned versions with the ones on `main`.
- [`GLOSSARY.md`](GLOSSARY.md) defines the terms used here, and [`docs/adr/`](docs/adr) records the main decisions.
