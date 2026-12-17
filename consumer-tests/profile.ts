import { MatchersV3 } from "@pact-foundation/pact";
import type { DataState } from "./data-states";

const { boolean, string } = MatchersV3;

// The usernames that the Provider States create.
export const USER = "jacob";
export const OTHER_USER = "celeste";

// What the Consumer requires of a profile, and of an article's author.
export function profile(username: string, following: boolean, optional: DataState["optional"]) {
  return {
    username: string(username),
    bio: optional(string("I work at a state farm")),
    image: optional(string(`https://example.com/${username}.png`)),
    following: boolean(following),
  };
}
