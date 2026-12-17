import { attachAuthInterceptor } from "~shared/api/api.instance";
import { store } from "~shared/store";
import { resetSession, setSession } from "~entities/session/session.model";
import { onTestFinished } from "vitest";

const EXAMPLE_TOKEN = "example-token";

// The same call as in the Consumer's app.tsx, which can't be imported without its user interface.
attachAuthInterceptor(() => store.getState().session?.token);

// The header of a request that needs a login. Verification replaces the example token with the real
// one that the Provider State returns. Pact's own `fromProviderState` would accept any text here, so
// this also checks that the Consumer sends its session's token.
export const loginHeader = {
  Authorization: {
    "pact:matcher:type": "regex",
    regex: `^Bearer ${EXAMPLE_TOKEN}$`,
    "pact:generator:type": "ProviderState",
    expression: "Bearer ${token}",
    value: `Bearer ${EXAMPLE_TOKEN}`,
  },
};

// Starts a session in the Consumer, which ends with the test.
export function logIn(): void {
  store.dispatch(
    setSession({
      username: "jacob",
      email: "jacob@example.com",
      bio: "",
      image: "",
      token: EXAMPLE_TOKEN,
    }),
  );
  onTestFinished(() => {
    store.dispatch(resetSession());
  });
}
