FROM provider-image

COPY --from=ghcr.io/astral-sh/uv:0.13.15 /uv /usr/local/bin/uv
COPY pyproject.toml uv.lock /tmp/verification/
RUN uv export --project /tmp/verification --locked --no-dev --output-file /tmp/verification/requirements.txt \
    && uv pip install --system --requirements /tmp/verification/requirements.txt
