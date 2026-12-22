import { MatchersV3, Pact, type V3MockServer } from "@pact-foundation/pact";
import { api } from "~shared/api/api.instance";

// Give each Interaction exactly one Provider State: verification resets the data for every state
// it sets up, so a second one would delete the first.
export const contract = new Pact({
  consumer: "realworld-react-fsd",
  provider: "realworld-django-ninja",
  dir: "pacts",
});

// The Consumer treats every 2xx status the same, so the Contract accepts any of them.
export const success = MatchersV3.matchStatus(200, MatchersV3.HTTPResponseStatusClass.Success);

// It also reads the messages of every error the same way, whichever status it has.
export const failure = MatchersV3.matchStatus(422, MatchersV3.HTTPResponseStatusClass.Error);

// The Consumer's builds set a base URL that ends in /api, so the Contract's paths start with it.
export function useMockProvider(mockProvider: V3MockServer): void {
  api.defaults.baseURL = `${mockProvider.url}/api`;
}
