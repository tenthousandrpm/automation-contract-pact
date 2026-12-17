import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { followProfile, getProfileByUsername, unfollowProfile } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates, type DataState } from "./data-states";
import { logIn, loginHeader } from "./login";

const { boolean, reify, string } = MatchersV3;

function profileBody(username: string, following: boolean, optional: DataState["optional"]) {
  return {
    profile: {
      username: string(username),
      bio: optional(string("I work at a state farm")),
      image: optional(string(`https://example.com/${username}.png`)),
      following: boolean(following),
    },
  };
}

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  it("gets a profile without a login", async () => {
    const body = profileBody("jacob", false, optional);

    await contract
      .addInteraction()
      .given(`a user ${given}`)
      .uponReceiving("a request to get a profile")
      .withRequest("GET", "/api/profiles/jacob")
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);

        const response = await getProfileByUsername("jacob");

        expect(response.data).toEqual(reify(body));
      });
  });

  it("follows a profile", async () => {
    const body = profileBody("celeste", true, optional);

    await contract
      .addInteraction()
      .given(`a logged-in user not following another user ${given}`)
      .uponReceiving("a request to follow a profile")
      .withRequest("POST", "/api/profiles/celeste/follow", (request) => {
        request.headers(loginHeader).jsonBody({});
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await followProfile("celeste");

        expect(response.data).toEqual(reify(body));
      });
  });

  it("unfollows a profile", async () => {
    const body = profileBody("celeste", false, optional);

    await contract
      .addInteraction()
      .given(`a logged-in user following another user ${given}`)
      .uponReceiving("a request to unfollow a profile")
      .withRequest("DELETE", "/api/profiles/celeste/follow", (request) => {
        request.headers(loginHeader);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await unfollowProfile("celeste");

        expect(response.data).toEqual(reify(body));
      });
  });
});
