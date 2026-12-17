export interface DataState {
  name: string;
  // Ends the Provider State's name, as in "a user with every optional value".
  given: string;
  // What the Consumer expects for an optional value that its schema allows to be null.
  optional: <T>(value: T) => T | null;
}

// A response with optional values is checked in both.
export const dataStates: DataState[] = [
  { name: "Minimal State", given: "with only the required data", optional: () => null },
  { name: "Complete State", given: "with every optional value", optional: (value) => value },
];
