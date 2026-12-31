# The tools that `make` runs, so that they don't have to be installed. Each stage installs its
# dependencies first, and then copies the repository. The recorded Contract is the only thing that
# leaves these containers.

# The Node.js version is also in .nvmrc.
FROM node:22.13.0-slim AS node
ENV PACT_DO_NOT_TRACK=true
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# The Consumer's own lockfile decides its library versions. Only what its code needs at runtime is
# installed, and no install scripts run.
COPY consumer/package.json consumer/yarn.lock consumer/
RUN npx --yes yarn@1.22.22 --cwd consumer install --frozen-lockfile --production --ignore-scripts
COPY . .
# `make consumer` runs as the current user. Vitest writes temporary files to these two directories, and
# a clone made with a strict umask has files that only their owner, here root, can read.
RUN chmod a+w . node_modules \
    && find . -name node_modules -prune -o ! -perm -a+r -exec chmod a+rX {} +

# The Python version is also in .python-version.
FROM python:3.12-slim-bookworm AS python
COPY --from=ghcr.io/astral-sh/uv:0.13.15 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked
ENV PATH="/app/.venv/bin:$PATH"
COPY . .
