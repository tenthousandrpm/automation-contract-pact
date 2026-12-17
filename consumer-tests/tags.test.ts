import { MatchersV3 } from "@pact-foundation/pact";
import { expect, it } from "vitest";
import { getAllTags } from "~shared/api/api.service";
import { contract, useMockProvider } from "./contract";

const { eachLike } = MatchersV3;

// The response has no optional values, so its Minimal State and Complete State are the same.
it("lists the tags", async () => {
  await contract
    .addInteraction()
    .given("a tag exists")
    .uponReceiving("a request to list the tags")
    .withRequest("GET", "/api/tags")
    .willRespondWith(200, (response) => {
      response.jsonBody({ tags: eachLike("dragons") });
    })
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);

      const response = await getAllTags();

      expect(response.data).toEqual({ tags: ["dragons"] });
    });
});
