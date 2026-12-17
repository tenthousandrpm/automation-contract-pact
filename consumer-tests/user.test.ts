import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { getUser, loginUser, registerUser, updateUser } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates } from "./data-states";
import { logIn, loginHeader } from "./login";

const { string } = MatchersV3;

const bio = "I work at a state farm";
const image = "https://example.com/jacob.png";

// The Provider States create a user with this email and password.
const credentials = { email: "jacob@example.com", password: "jacob-password" };

// A new user has no optional values yet, so registering only has a Minimal State.
it("registers a user", async () => {
  const registration = { user: { username: "jacob", ...credentials } };

  await contract
    .addInteraction()
    .given("no users exist")
    .uponReceiving("a request to register")
    .withRequest("POST", "/api/users", (request) => {
      request.jsonBody(registration);
    })
    .willRespondWith(success, (response) => {
      response.jsonBody({
        user: {
          email: string(credentials.email),
          token: string("new-token"),
          username: string("jacob"),
          bio: null,
          image: null,
        },
      });
    })
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);

      const response = await registerUser(registration);

      expect(response.data).toEqual({
        user: {
          email: credentials.email,
          token: "new-token",
          username: "jacob",
          bio: null,
          image: null,
        },
      });
    });
});

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  const expectedUser = {
    user: {
      email: string(credentials.email),
      token: string("new-token"),
      username: string("jacob"),
      bio: optional(string(bio)),
      image: optional(string(image)),
    },
  };
  const user = {
    user: {
      email: credentials.email,
      token: "new-token",
      username: "jacob",
      bio: optional(bio),
      image: optional(image),
    },
  };

  it("logs in", async () => {
    await contract
      .addInteraction()
      .given(`a user ${given}`)
      .uponReceiving("a request to log in")
      .withRequest("POST", "/api/users/login", (request) => {
        request.jsonBody({ user: credentials });
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(expectedUser);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);

        const response = await loginUser({ user: credentials });

        expect(response.data).toEqual(user);
      });
  });

  it("gets the current user", async () => {
    await contract
      .addInteraction()
      .given(`a logged-in user ${given}`)
      .uponReceiving("a request to get the current user")
      .withRequest("GET", "/api/user", (request) => {
        request.headers(loginHeader);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(expectedUser);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await getUser();

        expect(response.data).toEqual(user);
      });
  });

  // The Consumer's settings form always sends all five fields. An unset value, and a password that
  // the user doesn't change, are sent as empty text.
  it.each([
    { request: "a request to update the user with a new password", password: "new-password" },
    { request: "a request to update the user without a new password", password: "" },
  ])("sends $request", async ({ request: description, password }) => {
    const update = {
      user: {
        email: credentials.email,
        username: "jacob",
        bio: optional(bio) ?? "",
        image: optional(image) ?? "",
        password,
      },
    };

    await contract
      .addInteraction()
      .given(`a logged-in user ${given}`)
      .uponReceiving(description)
      .withRequest("PUT", "/api/user", (request) => {
        request.headers(loginHeader).jsonBody(update);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(expectedUser);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await updateUser(update);

        expect(response.data).toEqual(user);
      });
  });
});
