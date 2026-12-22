import { MatchersV3 } from "@pact-foundation/pact";
import { expect, it } from "vitest";
import { getUser, registerUser } from "~shared/api/api.service";
import { store } from "~shared/store";
import { contract, failure, useMockProvider } from "./contract";
import { logIn, loginHeader } from "./login";

const { eachLike, eachValueMatches } = MatchersV3;

// The Consumer only relies on the status here, so the Contract leaves out the body.
it("ends the session when its login token is rejected", async () => {
  await contract
    .addInteraction()
    .given("a user whose login has expired")
    .uponReceiving("a request to get the current user")
    .withRequest("GET", "/api/user", (request) => {
      request.headers(loginHeader);
    })
    .willRespondWith(401)
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);
      logIn();

      await expect(getUser()).rejects.toMatchObject({ response: { status: 401 } });

      expect(store.getState().session).toBeNull();
    });
});

// The Consumer only checks that a username isn't too short. The Provider also limits its length.
it("turns a validation error into readable messages", async () => {
  const registration = {
    user: { username: "j".repeat(61), email: "jacob@example.com", password: "jacob-password" },
  };

  await contract
    .addInteraction()
    .given("no users exist")
    .uponReceiving("a request to register with a username that is too long")
    .withRequest("POST", "/api/users", (request) => {
      request.jsonBody(registration);
    })
    .willRespondWith(failure, (response) => {
      // The Consumer accepts any field names, each with a list of texts.
      response.jsonBody({
        errors: eachValueMatches({ username: ["is too long"] }, eachLike("is too long")),
      });
    })
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);

      await expect(registerUser(registration)).rejects.toMatchObject({
        response: { data: ["username is too long"] },
      });
    });
});
