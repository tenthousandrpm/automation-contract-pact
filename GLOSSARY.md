# Contract Test Framework

A contract test suite that checks whether the RealWorld frontend and backend can still work together, without running them together.

## Language

**Consumer**:
The RealWorld React frontend, which sends requests to the **Provider**. It is the only one.
_Avoid_: Client, frontend, UI

**Provider**:
The RealWorld Django Ninja API, which answers the **Consumer**. It is the only one.
_Avoid_: Backend, server, SUT

**Contract**:
The requests the **Consumer** sends and the parts of each response it relies on. It leaves out anything the **Consumer** doesn't need.
_Avoid_: Spec, schema, pact file

**Interaction**:
One request in the **Contract** and the response the **Consumer** expects to it, given a **Provider State**.
_Avoid_: Test case, scenario, example

**Provider State**:
The data the **Provider** must hold before an **Interaction**.
_Avoid_: Fixture, precondition, seed

**Minimal State**:
A **Provider State** where only the data the **Provider** requires has been set, and each list holds one such item.
_Avoid_: Empty state, default state

**Complete State**:
A **Provider State** where every optional value is also set.
_Avoid_: Full state, happy path

**Mismatch**:
A difference between what the **Contract** says and what the **Provider** does. Either side can be at fault. Mismatches are reported, not fixed.
_Avoid_: Backend bug, contract violation, breaking change

**Known Mismatch**:
A **Mismatch** that has been reported as an issue, so the **Interactions** it affects are expected to fail.
_Avoid_: Pending, skipped, ignored
