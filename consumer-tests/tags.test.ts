import { MatchersV3 } from "@pact-foundation/pact";
import { expect, it } from "vitest";
import { getAllTags } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";

const { eachLike } = MatchersV3;

// Tags have no optional values, so the Minimal State and the Complete State are the same.
it("lists the tags", async () => {
  await contract
    .addInteraction()
    .given("a tag exists")
    .uponReceiving("a request to list the tags")
    .withRequest("GET", "/api/tags")
    .willRespondWith(success, (response) => {
      response.jsonBody({ tags: eachLike("dragons") });
    })
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);

      const response = await getAllTags();

      expect(response.data).toEqual({ tags: ["dragons"] });
    });
});
