import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { getUser, loginUser, registerUser, updateUser } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates, type DataState } from "./data-states";
import { logIn, loginHeader } from "./login";

const { reify, string } = MatchersV3;

const bio = "I work at a state farm";
const image = "https://example.com/jacob.png";

// The Provider States create a user with this email and password.
const credentials = { email: "jacob@example.com", password: "jacob-password" };

function userBody(username: string, optional: DataState["optional"]) {
  return {
    user: {
      email: string(credentials.email),
      token: string("new-token"),
      username: string(username),
      bio: optional(string(bio)),
      image: optional(string(image)),
    },
  };
}

// Registering can't set the optional values, so it only has a Minimal State.
it("registers a user", async () => {
  const registration = { user: { username: "jacob", ...credentials } };
  const body = userBody("jacob", () => null);

  await contract
    .addInteraction()
    .given("no users exist")
    .uponReceiving("a request to register")
    .withRequest("POST", "/api/users", (request) => {
      request.jsonBody(registration);
    })
    .willRespondWith(success, (response) => {
      response.jsonBody(body);
    })
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);

      const response = await registerUser(registration);

      expect(response.data).toEqual(reify(body));
    });
});

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  it("logs in", async () => {
    const body = userBody("jacob", optional);

    await contract
      .addInteraction()
      .given(`a user ${given}`)
      .uponReceiving("a request to log in")
      .withRequest("POST", "/api/users/login", (request) => {
        request.jsonBody({ user: credentials });
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);

        const response = await loginUser({ user: credentials });

        expect(response.data).toEqual(reify(body));
      });
  });

  it("gets the current user", async () => {
    const body = userBody("jacob", optional);

    await contract
      .addInteraction()
      .given(`a logged-in user ${given}`)
      .uponReceiving("a request to get the current user")
      .withRequest("GET", "/api/user", (request) => {
        request.headers(loginHeader);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await getUser();

        expect(response.data).toEqual(reify(body));
      });
  });

  // The Consumer's settings form sends all five fields, whichever ones the user changed. An unset
  // value, and a password that stays the same, are sent as empty text.
  it.each([
    { change: "with a new password", password: "new-password" },
    { change: "without a new password", password: "" },
  ])("updates the user's name $change", async ({ change, password }) => {
    const update = {
      user: {
        email: credentials.email,
        username: "jacob-renamed",
        bio: optional(bio) ?? "",
        image: optional(image) ?? "",
        password,
      },
    };
    const body = userBody("jacob-renamed", optional);

    await contract
      .addInteraction()
      .given(`a logged-in user ${given}`)
      .uponReceiving(`a request to update the user ${change}`)
      .withRequest("PUT", "/api/user", (request) => {
        request.headers(loginHeader).jsonBody(update);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await updateUser(update);

        expect(response.data).toEqual(reify(body));
      });
  });
});
