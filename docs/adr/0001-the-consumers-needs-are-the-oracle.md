# Judge the Provider by what the Consumer relies on, not by the Official Spec

The Contract holds only the requests the Consumer sends and the response parts it relies on, even where that differs from the RealWorld project's Official Spec. `automation-api-pytest` already judges the same API by that spec, so repeating it here would add no new information. What it can't show is whether this Consumer and this Provider work together.

## Consequences

- A Provider change that breaks the Official Spec but not the Consumer passes here, on purpose.
- A Mismatch doesn't say which side is wrong. It is reported as an issue and never fixed here, because both applications are only targets. The Contract is never loosened to make it pass.
