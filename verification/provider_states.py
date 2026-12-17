"""Sets up the Provider States that the Contract names, through the Provider's Django models."""

from collections.abc import Callable

from articles.models import Tag
from django.core.management import call_command


def set_up(state: str) -> None:
    """Delete all the Provider's data, then create what the Provider State needs."""
    call_command("flush", interactive=False, verbosity=0)
    PROVIDER_STATES[state]()


def a_tag_exists() -> None:
    Tag.objects.create(name="dragons")


PROVIDER_STATES: dict[str, Callable[[], None]] = {
    "a tag exists": a_tag_exists,
}
