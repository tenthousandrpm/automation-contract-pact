# Verify the Provider in Python and set up its data through Django

Verification runs in Python with `pact-python`, and creates the data each interaction needs through the Provider's Django models. `automation-api-pytest` deliberately uses only HTTP, but verification belongs to the Provider's side of a Contract, where a backend team would have its own code at hand.

## Considered Options

- **Verify from TypeScript and create data over HTTP**: one toolchain and no tie to Django, but setup would depend on the same endpoints being verified, and some states can't be reached that way.

## Consequences

- The repo has two toolchains, Node for the Consumer and Python for the Provider.
- A change to the Provider's models can break the setup without breaking the Contract.
