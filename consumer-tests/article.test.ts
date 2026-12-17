import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { transformFilterQueryToFilterQueryDto } from "~entities/article/article.lib";
import { getAllArticles, getArticleBySlug, getFeedArticles } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates, type DataState } from "./data-states";
import { logIn, loginHeader } from "./login";

const { boolean, eachLike, number, regex, reify, string } = MatchersV3;

// The values that the Provider States create. The user writes the articles, except in the feed,
// where the other user does. The other user also favorites an article.
const USER = "jacob";
const OTHER_USER = "celeste";
const SLUG = "how-to-train-your-dragon";
const TAG = "dragons";

// What the Consumer's schema accepts as a date and time: in UTC, with any number of decimals.
const dateTime = regex(
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?Z$/,
  "2026-01-31T09:30:00.123Z",
);

const tags = eachLike(TAG);

// The Consumer's schema doesn't require an article's body, so the Contract leaves it out.
function article(author: string, optional: DataState["optional"], tagList = optional(tags) ?? []) {
  return {
    slug: string(SLUG),
    title: string("How to train your dragon"),
    description: string("Ever wonder how?"),
    tagList,
    createdAt: dateTime,
    updatedAt: dateTime,
    favorited: boolean(false),
    favoritesCount: number(0),
    author: {
      username: string(author),
      bio: optional(string("I work at a state farm")),
      image: optional(string(`https://example.com/${author}.png`)),
      following: boolean(false),
    },
  };
}

interface ListRequest {
  request: string;
  state: string;
  page: string;
  offset: string;
  filter: Record<string, string>;
  tagList?: typeof tags;
}

// The Consumer's pages never send more than one of the filters.
const listRequests: ListRequest[] = [
  { request: "list the articles", state: "an article", page: "1", offset: "0", filter: {} },
  {
    request: "list the second page of articles",
    state: "eleven articles",
    page: "2",
    offset: "10",
    filter: {},
  },
  {
    request: "list the articles with a tag",
    state: "a tagged article",
    page: "1",
    offset: "0",
    filter: { tag: TAG },
    // An article found by its tag has one in the Minimal State too.
    tagList: tags,
  },
  {
    request: "list the articles by an author",
    state: "an article",
    page: "1",
    offset: "0",
    filter: { author: USER },
  },
  {
    request: "list the articles favorited by a user",
    state: "an article favorited by another user",
    page: "1",
    offset: "0",
    filter: { favorited: OTHER_USER },
  },
];

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  it("gets an article without a login", async () => {
    const body = { article: article(USER, optional) };

    await contract
      .addInteraction()
      .given(`an article ${given}`)
      .uponReceiving("a request to get an article")
      .withRequest("GET", `/api/articles/${SLUG}`)
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);

        const response = await getArticleBySlug(SLUG);

        expect(response.data).toEqual(reify(body));
      });
  });

  it.each(listRequests)(
    "can $request",
    async ({ request, state, page, offset, filter, tagList }) => {
      const body = {
        articles: eachLike(article(USER, optional, tagList)),
        articlesCount: number(1),
      };

      await contract
        .addInteraction()
        .given(`${state} ${given}`)
        .uponReceiving(`a request to ${request}`)
        .withRequest("GET", "/api/articles", (request) => {
          request.query({ ...filter, offset, limit: "10" });
        })
        .willRespondWith(success, (response) => {
          response.jsonBody(body);
        })
        .executeTest(async (mockProvider) => {
          useMockProvider(mockProvider);

          // The Consumer's own code turns a page into paging values.
          const params = transformFilterQueryToFilterQueryDto({
            source: "global",
            page,
            ...filter,
          });
          const response = await getAllArticles({ params });

          expect(response.data).toEqual(reify(body));
        });
    },
  );

  it("gets the feed", async () => {
    const body = {
      articles: eachLike(article(OTHER_USER, optional)),
      articlesCount: number(1),
    };

    await contract
      .addInteraction()
      .given(`a logged-in user following the author of an article ${given}`)
      .uponReceiving("a request to get the feed")
      .withRequest("GET", "/api/articles/feed", (request) => {
        request.headers(loginHeader).query({ offset: "0", limit: "10" });
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const params = transformFilterQueryToFilterQueryDto({ source: "user", page: "1" });
        const response = await getFeedArticles({ params });

        expect(response.data).toEqual(reify(body));
      });
  });
});
