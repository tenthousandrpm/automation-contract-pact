"""Sets up the Provider States that the Contract names, through the Provider's Django models."""

from collections.abc import Callable
from functools import partial

from accounts.models import User
from articles.models import Article, Tag
from comments.models import Comment
from django.core.management import call_command
from helpers.jwt_utils import create_jwt_token
from jwt_ninja.models import Session

# Values that Pact puts into the request in place of the Contract's example ones.
type RequestValues = dict[str, str]


def set_up(state: str) -> RequestValues | None:
    """Delete all the Provider's data, then create what the Provider State needs."""
    call_command("flush", interactive=False, verbosity=0)
    return PROVIDER_STATES[state]()


def nothing() -> None:
    """Leave the Provider without any data."""


def a_tag() -> None:
    Tag.objects.create(name="dragons")


def a_user(*, complete: bool) -> None:
    create_user(complete=complete)


def a_logged_in_user(*, complete: bool) -> RequestValues:
    return log_in(create_user(complete=complete))


def a_user_whose_login_has_expired() -> RequestValues:
    user = create_user(complete=False)
    request_values = log_in(user)
    Session.invalidate_all_user_sessions(user)
    return request_values


def a_logged_in_user_and_another(*, following: bool, complete: bool) -> RequestValues:
    """Create two users. `complete` is about the other one, whose profile is requested."""
    user = create_user(complete=False)
    other = create_user("celeste", complete=complete)
    if following:
        other.followers.add(user)
    return log_in(user)


def an_article(*, complete: bool) -> None:
    create_article_by_user(complete=complete)


def eleven_articles(*, complete: bool) -> None:
    """Create one article more than fits on the Consumer's first page."""
    author = create_user(complete=complete)
    for number in range(1, 12):
        create_article(author, f"How to train your dragon {number}", complete=complete)


def a_tagged_article(*, complete: bool) -> None:
    add_tag(create_article_by_user(complete=complete))


def an_article_favorited_by_another_user(*, complete: bool) -> None:
    article = create_article_by_user(complete=complete)
    article.favorites.add(create_user("celeste", complete=False))


def a_logged_in_user_following_the_author_of_an_article(*, complete: bool) -> RequestValues:
    """Create two users. `complete` is about the other one, the author, and the article."""
    user = create_user(complete=False)
    author = create_user("celeste", complete=complete)
    author.followers.add(user)
    create_article(author, complete=complete)
    return log_in(user)


def a_logged_in_author_of_an_article(*, complete: bool) -> RequestValues:
    return log_in(create_article_by_user(complete=complete).author)


def a_logged_in_user_and_an_article_by_another(*, favorited: bool, complete: bool) -> RequestValues:
    """Create two users. `complete` is about the other one, the author, and the article."""
    user = create_user(complete=False)
    article = create_article(create_user("celeste", complete=complete), complete=complete)
    if favorited:
        article.favorites.add(user)
    return log_in(user)


def a_comment(*, complete: bool) -> None:
    create_comment_by_user(complete=complete)


def a_logged_in_author_of_a_comment(*, complete: bool) -> RequestValues:
    return log_in(create_comment_by_user(complete=complete).author)


def create_comment_by_user(*, complete: bool) -> Comment:
    """Create a comment on another user's article. `complete` is about the comment's author."""
    article = create_article(create_user("celeste", complete=False), complete=False)
    # The Contract's request to delete the comment has this ID in its path.
    return Comment.objects.create(
        id=1, article=article, author=create_user(complete=complete), content="Thank you so much!"
    )


def create_article_by_user(*, complete: bool) -> Article:
    return create_article(create_user(complete=complete), complete=complete)


def create_article(
    author: User, title: str = "How to train your dragon", *, complete: bool
) -> Article:
    """Create an article. The Provider's API requires everything except the tags."""
    article = Article.objects.create(
        author=author, title=title, summary="Ever wonder how?", content="It takes a Jacobian"
    )
    if complete:
        add_tag(article)
    return article


def add_tag(article: Article) -> None:
    article.tags.add(Tag.objects.get_or_create(name="dragons")[0])


def create_user(username: str = "jacob", *, complete: bool) -> User:
    """Create a user. The default one has the email and password that the Consumer logs in with."""
    optional = (
        {"bio": "I work at a state farm", "image": f"https://example.com/{username}.png"}
        if complete
        else {}
    )
    return User.objects.create_user(
        f"{username}@example.com", f"{username}-password", username=username, **optional
    )


def log_in(user: User) -> RequestValues:
    """Create a real login token, which replaces the example one in the Authorization header."""
    return {"token": create_jwt_token(user)}


PROVIDER_STATES: dict[str, Callable[[], RequestValues | None]] = {
    "a tag exists": a_tag,
    "no users exist": nothing,
    "a user with only the required data": partial(a_user, complete=False),
    "a user with every optional value": partial(a_user, complete=True),
    "a logged-in user with only the required data": partial(a_logged_in_user, complete=False),
    "a logged-in user with every optional value": partial(a_logged_in_user, complete=True),
    "a user whose login has expired": a_user_whose_login_has_expired,
    "a logged-in user not following another user with only the required data": partial(
        a_logged_in_user_and_another, following=False, complete=False
    ),
    "a logged-in user not following another user with every optional value": partial(
        a_logged_in_user_and_another, following=False, complete=True
    ),
    "a logged-in user following another user with only the required data": partial(
        a_logged_in_user_and_another, following=True, complete=False
    ),
    "a logged-in user following another user with every optional value": partial(
        a_logged_in_user_and_another, following=True, complete=True
    ),
    "an article with only the required data": partial(an_article, complete=False),
    "an article with every optional value": partial(an_article, complete=True),
    "eleven articles with only the required data": partial(eleven_articles, complete=False),
    "eleven articles with every optional value": partial(eleven_articles, complete=True),
    "a tagged article with only the required data": partial(a_tagged_article, complete=False),
    "a tagged article with every optional value": partial(a_tagged_article, complete=True),
    "an article favorited by another user with only the required data": partial(
        an_article_favorited_by_another_user, complete=False
    ),
    "an article favorited by another user with every optional value": partial(
        an_article_favorited_by_another_user, complete=True
    ),
    "a logged-in user following the author of an article with only the required data": partial(
        a_logged_in_user_following_the_author_of_an_article, complete=False
    ),
    "a logged-in user following the author of an article with every optional value": partial(
        a_logged_in_user_following_the_author_of_an_article, complete=True
    ),
    "a logged-in author of an article with only the required data": partial(
        a_logged_in_author_of_an_article, complete=False
    ),
    "a logged-in author of an article with every optional value": partial(
        a_logged_in_author_of_an_article, complete=True
    ),
    "a logged-in user not favoriting an article with only the required data": partial(
        a_logged_in_user_and_an_article_by_another, favorited=False, complete=False
    ),
    "a logged-in user not favoriting an article with every optional value": partial(
        a_logged_in_user_and_an_article_by_another, favorited=False, complete=True
    ),
    "a logged-in user favoriting an article with only the required data": partial(
        a_logged_in_user_and_an_article_by_another, favorited=True, complete=False
    ),
    "a logged-in user favoriting an article with every optional value": partial(
        a_logged_in_user_and_an_article_by_another, favorited=True, complete=True
    ),
    "a comment with only the required data": partial(a_comment, complete=False),
    "a comment with every optional value": partial(a_comment, complete=True),
    "a logged-in author of a comment with only the required data": partial(
        a_logged_in_author_of_a_comment, complete=False
    ),
}
