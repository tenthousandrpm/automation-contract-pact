import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { followProfile, getProfileByUsername, unfollowProfile } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates } from "./data-states";
import { logIn, loginHeader } from "./login";
import { OTHER_USER, profile, USER } from "./profile";

const { reify } = MatchersV3;

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  it("gets a profile without a login", async () => {
    const body = { profile: profile(USER, false, optional) };

    await contract
      .addInteraction()
      .given(`a user ${given}`)
      .uponReceiving("a request to get a profile")
      .withRequest("GET", `/api/profiles/${USER}`)
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);

        const response = await getProfileByUsername(USER);

        expect(response.data).toEqual(reify(body));
      });
  });

  it("follows a profile", async () => {
    const body = { profile: profile(OTHER_USER, true, optional) };

    await contract
      .addInteraction()
      .given(`a logged-in user not following another user ${given}`)
      .uponReceiving("a request to follow a profile")
      .withRequest("POST", `/api/profiles/${OTHER_USER}/follow`, (request) => {
        request.headers(loginHeader).jsonBody({});
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await followProfile(OTHER_USER);

        expect(response.data).toEqual(reify(body));
      });
  });

  it("unfollows a profile", async () => {
    const body = { profile: profile(OTHER_USER, false, optional) };

    await contract
      .addInteraction()
      .given(`a logged-in user following another user ${given}`)
      .uponReceiving("a request to unfollow a profile")
      .withRequest("DELETE", `/api/profiles/${OTHER_USER}/follow`, (request) => {
        request.headers(loginHeader);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await unfollowProfile(OTHER_USER);

        expect(response.data).toEqual(reify(body));
      });
  });
});
