.DEFAULT_GOAL := help
# The steps of `make test` depend on each other, so they never run in parallel.
.NOTPARALLEL:

BROKER_PORT ?= 9292
BROKER_URL := http://localhost:$(BROKER_PORT)
# The commit checked out in each submodule. It is empty until `applications` fetches it.
CONSUMER_VERSION = $(shell git --git-dir=consumer/.git rev-parse HEAD 2>/dev/null)
PROVIDER_VERSION = $(shell git --git-dir=provider/.git rev-parse HEAD 2>/dev/null)
# The checkout whose Contract `consumer` records. `can-i-deploy` also uses a new one of main,
# which has no older Contract to delete.
CHECKOUT := .
# Where `consumer` leaves the Contract, and `publish` finds it.
PACTS = $(CHECKOUT)/pacts
TOOLS_DOCKERFILE := $(CURDIR)/tools/Dockerfile
# The commit that `can-i-deploy` compares with.
MAIN ?= origin/main
export BROKER_PORT BROKER_URL CONSUMER_VERSION PROVIDER_VERSION MAIN CHECKOUT PACTS TOOLS_DOCKERFILE
# Pact reports anonymous usage data unless told not to.
export PACT_DO_NOT_TRACK := true

.PHONY: help setup up down consumer publish provider test can-i-deploy unit lint format \
	node applications node-image python-image

help: ## Show the available commands
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  %-12s %s\n", $$1, $$2}'

# Only `format` and running the tools directly need this. As in tools/Dockerfile, the Consumer gets
# only what its code needs at runtime. No install scripts run: one of them changes Git's settings.
setup: node ## Install the tools on this machine, for development. Needs Node.js and uv
	git submodule update --init consumer provider
	npm ci
	npx --yes yarn@1.22.22 --cwd consumer install --frozen-lockfile --production --ignore-scripts
	uv sync

up: applications ## Start the Pact Broker and the Provider, and wait until they are ready
	docker compose up --build --detach --wait
	@echo "Pact Broker: $(BROKER_URL)"

down: ## Stop everything, and delete the broker's and the Provider's data
	docker compose --profile verification --profile tools down --volumes

consumer: applications node-image ## Run the Consumer's API code against a mock Provider, and record the Contract
	rm -rf pacts
	@# Created here and written to as the current user, or it would belong to root. That user cannot
	@# write next to the config file, as the default config loader does.
	mkdir -p $(PACTS)
	docker compose run --rm --user "$$(id -u):$$(id -g)" node npx vitest run --configLoader runner

publish: up node-image ## Publish the recorded Contract to the Pact Broker
	docker compose run --rm node npx pact broker publish pacts \
		--consumer-app-version $(CONSUMER_VERSION) --broker-base-url http://broker:9292

provider: up ## Verify the Provider, publish the result, and let the Known Mismatch gate decide
	docker compose build --quiet verification
	docker compose run --rm verification

test: consumer publish provider ## Run the full pipeline: consumer, publish and provider

can-i-deploy: applications node-image ## Show whether either application could be released next to main's version of the other
	scripts/can-i-deploy.sh

unit: python-image ## Test the Known Mismatch gate on made-up results
	docker compose run --rm python pytest

lint: node-image python-image ## Check lint rules, formatting and types
	docker compose run --rm node sh -c "npx eslint . && npx prettier --check . && npx tsc"
	docker compose run --rm python sh -c "ruff check && ruff format --check && mypy"

format: ## Fix lint problems and format the code. Needs `make setup`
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

# Fetches each one only when it is missing, so that other versions can be checked out and tried.
applications:
	@test -e consumer/.git || git submodule update --init consumer
	@test -e provider/.git || git submodule update --init provider
	@! git submodule status consumer provider | grep '^+' || \
		echo "These aren't the pinned versions. To get those, run 'git submodule update consumer provider'."

node-image: applications
	docker compose build node

python-image:
	docker compose build python
