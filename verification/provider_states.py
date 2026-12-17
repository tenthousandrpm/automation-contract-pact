"""Sets up the Provider States that the Contract names, through the Provider's Django models."""

from collections.abc import Callable
from functools import partial

from accounts.models import User
from articles.models import Tag
from django.core.management import call_command
from helpers.jwt_utils import create_jwt_token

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


def create_user(username: str = "jacob", *, complete: bool) -> User:
    """Create a user. The default one has the email and password that the Consumer logs in with."""
    optional = (
        {"bio": "I work at a state farm", "image": "https://example.com/jacob.png"}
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
}
