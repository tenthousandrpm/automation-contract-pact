import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { transformFilterQueryToFilterQueryDto } from "~entities/article/article.lib";
import { transformCreateArticleToCreateArticleDto } from "~features/article/create-article/create-article.lib";
import { transformUpdateArticleToUpdateArticleDto } from "~features/article/update-article/update-article.lib";
import {
  createArticle,
  deleteArticle,
  favoriteArticle,
  getAllArticles,
  getArticleBySlug,
  getFeedArticles,
  unfavoriteArticle,
  updateArticle,
} from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates } from "./data-states";
import { logIn, loginHeader } from "./login";
import { OTHER_USER, profile, USER } from "./profile";

const { boolean, eachLike, number, regex, reify, string } = MatchersV3;

// The values that the Provider States create.
const SLUG = "how-to-train-your-dragon";
const TITLE = "How to train your dragon";
const TAG = "dragons";

// What the Consumer's schema accepts as a date and time: in UTC, with any number of decimals.
const dateTime = regex(
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?Z$/,
  "2026-01-31T09:30:00.123Z",
);

const tags = eachLike(TAG);

// The Consumer's schema doesn't require an article's body, so the Contract leaves it out.
function article(
  author: ReturnType<typeof profile>,
  tagList: typeof tags | string[],
  { slug = SLUG, title = TITLE, favorited = false, favoritesCount = 0 } = {},
) {
  return {
    slug: string(slug),
    title: string(title),
    description: string("Ever wonder how?"),
    tagList,
    createdAt: dateTime,
    updatedAt: dateTime,
    favorited: boolean(favorited),
    favoritesCount: number(favoritesCount),
    author,
  };
}

interface ListRequest {
  action: string;
  state: string;
  page?: string;
  offset?: string;
  filter?: Record<string, string>;
  tagList?: typeof tags;
  favoritesCount?: number;
  articlesCount?: number;
}

// The Consumer's pages never send more than one of the filters.
const listRequests: ListRequest[] = [
  { action: "list the articles", state: "an article" },
  {
    action: "list the second page of articles",
    state: "eleven articles",
    page: "2",
    offset: "10",
    articlesCount: 11,
  },
  {
    action: "list the articles with a tag",
    state: "a tagged article",
    filter: { tag: TAG },
    // An article found by its tag has one in the Minimal State too.
    tagList: tags,
  },
  { action: "list the articles by an author", state: "an article", filter: { author: USER } },
  {
    action: "list the articles favorited by a user",
    state: "an article favorited by another user",
    filter: { favorited: OTHER_USER },
    favoritesCount: 1,
  },
];

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  const optionalTags = optional(tags) ?? [];

  it("gets an article without a login", async () => {
    const body = { article: article(profile(USER, false, optional), optionalTags) };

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

  it.each(listRequests)("can $action", async (listRequest) => {
    const { action, state, page = "1", offset = "0", filter = {} } = listRequest;
    const { tagList = optionalTags, favoritesCount, articlesCount = 1 } = listRequest;
    const author = profile(USER, false, optional);
    const body = {
      articles: eachLike(article(author, tagList, { favoritesCount })),
      articlesCount: number(articlesCount),
    };

    await contract
      .addInteraction()
      .given(`${state} ${given}`)
      .uponReceiving(`a request to ${action}`)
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
  });

  it("gets the feed", async () => {
    const body = {
      articles: eachLike(article(profile(OTHER_USER, true, optional), optionalTags)),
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

  it("creates an article", async () => {
    // The Consumer's editor has one text field for the tags.
    const newArticle = transformCreateArticleToCreateArticleDto({
      title: TITLE,
      description: "Ever wonder how?",
      body: "It takes a Jacobian",
      tagList: optional(TAG) ?? "",
    });
    const body = { article: article(profile(USER, false, optional), optionalTags) };

    await contract
      .addInteraction()
      .given(`a logged-in user ${given}`)
      .uponReceiving("a request to create an article")
      .withRequest("POST", "/api/articles", (request) => {
        request.headers(loginHeader).jsonBody(newArticle);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await createArticle(newArticle);

        expect(response.data).toEqual(reify(body));
      });
  });

  it("updates an article's title", async () => {
    const title = "How to ride your dragon";
    // The Consumer's editor sends every field, whichever ones the user changed.
    const update = transformUpdateArticleToUpdateArticleDto({
      slug: SLUG,
      title,
      description: "Ever wonder how?",
      body: "It takes a Jacobian",
      tagList: optional(TAG) ?? "",
    });
    const body = {
      article: article(profile(USER, false, optional), optionalTags, {
        slug: "how-to-ride-your-dragon",
        title,
      }),
    };

    await contract
      .addInteraction()
      .given(`a logged-in author of an article ${given}`)
      .uponReceiving("a request to update an article")
      .withRequest("PUT", `/api/articles/${SLUG}`, (request) => {
        request.headers(loginHeader).jsonBody(update);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await updateArticle(SLUG, update);

        expect(response.data).toEqual(reify(body));
      });
  });

  it("favorites an article", async () => {
    const body = {
      article: article(profile(OTHER_USER, false, optional), optionalTags, {
        favorited: true,
        favoritesCount: 1,
      }),
    };

    await contract
      .addInteraction()
      .given(`a logged-in user not favoriting an article ${given}`)
      .uponReceiving("a request to favorite an article")
      .withRequest("POST", `/api/articles/${SLUG}/favorite`, (request) => {
        request.headers(loginHeader).jsonBody({});
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await favoriteArticle(SLUG);

        expect(response.data).toEqual(reify(body));
      });
  });

  it("unfavorites an article", async () => {
    const body = { article: article(profile(OTHER_USER, false, optional), optionalTags) };

    await contract
      .addInteraction()
      .given(`a logged-in user favoriting an article ${given}`)
      .uponReceiving("a request to unfavorite an article")
      .withRequest("DELETE", `/api/articles/${SLUG}/favorite`, (request) => {
        request.headers(loginHeader);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await unfavoriteArticle(SLUG);

        expect(response.data).toEqual(reify(body));
      });
  });
});

// Deleting returns no data, so it isn't checked in both states.
it("deletes an article", async () => {
  await contract
    .addInteraction()
    .given("a logged-in author of an article with only the required data")
    .uponReceiving("a request to delete an article")
    .withRequest("DELETE", `/api/articles/${SLUG}`, (request) => {
      request.headers(loginHeader);
    })
    .willRespondWith(success)
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);
      logIn();

      await expect(deleteArticle(SLUG)).resolves.toBeDefined();
    });
});
