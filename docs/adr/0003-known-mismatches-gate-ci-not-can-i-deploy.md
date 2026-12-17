# Let the list of Known Mismatches decide whether CI passes, not `can-i-deploy`

Mismatches are never fixed here, so once one is found `can-i-deploy` keeps answering "no" and would block every pull request. CI instead compares the failing Interactions with a list of Known Mismatches, each linked to its issue. It fails on any failure that isn't listed, and on any listed Interaction that passes. The Pact Broker still receives the true result, and `can-i-deploy` runs and is shown without blocking, because a real release pipeline would act on it.

## Considered Options

- **Block on `can-i-deploy`**: the usual choice, but CI would stay red and hide new Mismatches.
- **Pact's pending feature**: meant for new Contracts, and doesn't notice when a Known Mismatch starts to pass.
- **Leave failing Interactions out of the Contract**: everything would pass, but the Contract would no longer say what the Consumer relies on.
