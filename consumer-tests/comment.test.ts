import { MatchersV3 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { transformCreateCommentToCreateCommentDto } from "~features/comment/create-comment/create-comment.lib";
import { createComment, deleteComment, getAllComments } from "~shared/api/api.service";
import { contract, success, useMockProvider } from "./contract";
import { dataStates, type DataState } from "./data-states";
import { logIn, loginHeader } from "./login";
import { profile, USER } from "./profile";
import { dateTime, SLUG } from "./values";

const { eachLike, number, reify, string } = MatchersV3;

// The values that the Provider States create.
const COMMENT_ID = 1;
const BODY = "Thank you so much!";

function comment(optional: DataState["optional"]) {
  return {
    id: number(COMMENT_ID),
    createdAt: dateTime,
    updatedAt: dateTime,
    body: string(BODY),
    author: {
      ...profile(USER, false, optional),
      // Unlike a profile's, the Consumer's schema doesn't allow this image to be null.
      image: string(`https://example.com/${USER}.png`),
    },
  };
}

describe.each(dataStates)("in a $name", ({ given, optional }) => {
  it("lists an article's comments without a login", async () => {
    const body = { comments: eachLike(comment(optional)) };

    await contract
      .addInteraction()
      .given(`a comment ${given}`)
      .uponReceiving("a request to list the comments")
      .withRequest("GET", `/api/articles/${SLUG}/comments`)
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);

        const response = await getAllComments(SLUG);

        expect(response.data).toEqual(reify(body));
      });
  });

  it("creates a comment", async () => {
    const newComment = transformCreateCommentToCreateCommentDto({ slug: SLUG, body: BODY });
    const body = { comment: comment(optional) };

    await contract
      .addInteraction()
      .given(`a logged-in author of an article ${given}`)
      .uponReceiving("a request to create a comment")
      .withRequest("POST", `/api/articles/${SLUG}/comments`, (request) => {
        request.headers(loginHeader).jsonBody(newComment);
      })
      .willRespondWith(success, (response) => {
        response.jsonBody(body);
      })
      .executeTest(async (mockProvider) => {
        useMockProvider(mockProvider);
        logIn();

        const response = await createComment(SLUG, newComment);

        expect(response.data).toEqual(reify(body));
      });
  });
});

// Deleting returns no data, so it isn't checked in both states.
it("deletes a comment", async () => {
  await contract
    .addInteraction()
    .given("a logged-in author of a comment with only the required data")
    .uponReceiving("a request to delete a comment")
    .withRequest("DELETE", `/api/articles/${SLUG}/comments/${String(COMMENT_ID)}`, (request) => {
      request.headers(loginHeader);
    })
    .willRespondWith(success)
    .executeTest(async (mockProvider) => {
      useMockProvider(mockProvider);
      logIn();

      await expect(deleteComment(SLUG, COMMENT_ID)).resolves.toBeDefined();
    });
});
