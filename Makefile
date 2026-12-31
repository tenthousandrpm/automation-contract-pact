.DEFAULT_GOAL := help
# The steps of `make test` depend on each other, so they never run in parallel.
.NOTPARALLEL:

BROKER_PORT ?= 9292
BROKER_URL := http://localhost:$(BROKER_PORT)
# The commit checked out in each submodule. It stays empty, and `publish` and `provider` refuse to
# run, until `make setup` has fetched them.
CONSUMER_VERSION = $(shell git --git-dir=consumer/.git rev-parse HEAD 2>/dev/null)
PROVIDER_VERSION = $(shell git --git-dir=provider/.git rev-parse HEAD 2>/dev/null)
# Where `publish` finds the Contract.
PACTS := pacts
# The commit that `can-i-deploy` compares with.
MAIN ?= origin/main
export BROKER_PORT BROKER_URL CONSUMER_VERSION PROVIDER_VERSION MAIN
# Pact reports anonymous usage data unless told not to.
export PACT_DO_NOT_TRACK := true

.PHONY: help setup up down consumer publish provider test can-i-deploy unit lint format node versions

help: ## Show the available commands
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  %-12s %s\n", $$1, $$2}'

# The Consumer's own lockfile decides its library versions. Only what its code needs at runtime is
# installed, and no install scripts run, because one of them changes Git's settings.
setup: node ## Fetch both applications and install dependencies
	git submodule update --init consumer provider
	npm ci
	npx --yes yarn@1.22.22 --cwd consumer install --frozen-lockfile --production --ignore-scripts
	uv sync

up: ## Start the Pact Broker and the Provider, and wait until they are ready
	docker compose up --build --detach --wait
	@echo "Pact Broker: $(BROKER_URL)"

down: ## Stop everything, and delete the broker's and the Provider's data
	docker compose --profile verification down --volumes

consumer: ## Run the Consumer's API code against a mock Provider, and record the Contract
	rm -rf pacts
	npx vitest run

publish: versions up ## Publish the recorded Contract to the Pact Broker
	npx pact broker publish $(PACTS) --consumer-app-version $(CONSUMER_VERSION) --broker-base-url $(BROKER_URL)

provider: versions up ## Verify the Provider, publish the result, and let the Known Mismatch gate decide
	docker compose build --quiet verification
	docker compose run --rm verification

test: consumer publish provider ## Run the full pipeline: consumer, publish and provider

can-i-deploy: versions ## Show whether either application could be released next to main's version of the other
	scripts/can-i-deploy.sh

unit: ## Test the Known Mismatch gate on made-up results, without Docker
	uv run pytest

lint: ## Check lint rules, formatting and types
	npx eslint .
	npx prettier --check .
	npx tsc
	uv run ruff check
	uv run ruff format --check
	uv run mypy

format: ## Fix lint problems and format the code
	npx eslint --fix .
	npx prettier --write .
	uv run ruff check --fix
	uv run ruff format

# Asks npm, which knows what this project and all of its dependencies support. It installs nothing
# and doesn't use the network. Only npm's error has "code" in front, not the warning it prints instead
# when engine-strict is off, as in `make can-i-deploy`.
node:
	@command -v npm >/dev/null || \
		{ echo "Node.js is missing. Run 'nvm install' to get the right version, then try again."; exit 1; }
	@! npm ci --dry-run --offline 2>&1 | grep -q 'code EBADENGINE' || \
		{ echo "Node.js $$(node --version) isn't supported. Run 'nvm install' to get the right version, then try again."; exit 1; }

versions:
	@test -n "$(CONSUMER_VERSION)" && test -n "$(PROVIDER_VERSION)" || \
		{ echo "The applications are missing. Run 'make setup' first."; exit 1; }
