import { MatchersV3 } from "@pact-foundation/pact";

const { regex } = MatchersV3;

// The slug of the article that the Provider States create.
export const SLUG = "how-to-train-your-dragon";

// What the Consumer's schemas accept as a date and time: in UTC, with any number of decimals.
export const dateTime = regex(
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?Z$/,
  "2026-01-31T09:30:00.123Z",
);
