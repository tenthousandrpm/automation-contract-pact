# Coverage

The Contract has 46 Interactions. They cover all 19 HTTP calls in the Consumer's API code (`consumer/src/shared/api/api.service.ts`), and the two error responses it handles specially.

Each request is checked in one or two Provider States, and each of those is an Interaction. "Both" means the [Minimal State](../GLOSSARY.md) and the Complete State. "One" means that a single Interaction is enough: registering can't set the optional values, the tags have none, and the Consumer doesn't read the response to a deletion. ⚠️ marks a Known Mismatch.

## Calls

The Consumer's base URL adds `/api` in front of each path.

| Call                                    | Request                                | Provider States | Known Mismatch                                                                                |
| --------------------------------------- | -------------------------------------- | --------------- | --------------------------------------------------------------------------------------------- |
| **Articles**                            |                                        |                 |                                                                                               |
| `GET /articles/{slug}`                  | Get an article                         | Both            |                                                                                               |
| `GET /articles`                         | List the articles                      | Both            |                                                                                               |
|                                         | List the second page of articles       | Both            |                                                                                               |
|                                         | List the articles with a tag           | Both            |                                                                                               |
|                                         | List the articles by an author         | Both            |                                                                                               |
|                                         | List the articles favorited by a user  | Both            |                                                                                               |
| `GET /articles/feed`                    | Get the feed                           | Both            |                                                                                               |
| `POST /articles`                        | Create an article                      | Both            |                                                                                               |
| `PUT /articles/{slug}`                  | Update an article                      | Both            |                                                                                               |
| `DELETE /articles/{slug}`               | Delete an article                      | One             |                                                                                               |
| `POST /articles/{slug}/favorite`        | Favorite an article                    | Both            |                                                                                               |
| `DELETE /articles/{slug}/favorite`      | Unfavorite an article                  | Both            |                                                                                               |
| **Comments**                            |                                        |                 |                                                                                               |
| `GET /articles/{slug}/comments`         | List the comments                      | Both            | ⚠️ Minimal State, [#22](https://github.com/tenthousandrpm/automation-contract-pact/issues/22) |
| `POST /articles/{slug}/comments`        | Create a comment                       | Both            | ⚠️ Minimal State, [#22](https://github.com/tenthousandrpm/automation-contract-pact/issues/22) |
| `DELETE /articles/{slug}/comments/{id}` | Delete a comment                       | One             |                                                                                               |
| **Profiles**                            |                                        |                 |                                                                                               |
| `GET /profiles/{username}`              | Get a profile                          | Both            |                                                                                               |
| `POST /profiles/{username}/follow`      | Follow a profile                       | Both            |                                                                                               |
| `DELETE /profiles/{username}/follow`    | Unfollow a profile                     | Both            |                                                                                               |
| **User**                                |                                        |                 |                                                                                               |
| `GET /user`                             | Get the current user                   | Both            |                                                                                               |
| `POST /users/login`                     | Log in                                 | Both            |                                                                                               |
| `POST /users`                           | Register                               | One             |                                                                                               |
| `PUT /user`                             | Update the user with a new password    | Both            |                                                                                               |
|                                         | Update the user without a new password | Both            | ⚠️ Both, [#14](https://github.com/tenthousandrpm/automation-contract-pact/issues/14)          |
| **Tags**                                |                                        |                 |                                                                                               |
| `GET /tags`                             | List the tags                          | One             |                                                                                               |

## Error responses

| Response         | Interaction                                                                      | What the Consumer does with it                   |
| ---------------- | -------------------------------------------------------------------------------- | ------------------------------------------------ |
| `401`            | Get the current user, given a user whose login has expired                       | Ends the session                                 |
| Validation error | Register with a username that is too long, which the Consumer's own checks allow | Turns the `errors` object into readable messages |
