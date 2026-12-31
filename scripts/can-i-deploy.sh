#!/usr/bin/env bash
# Shows whether the checked-out Consumer and Provider could each be released on their own, next to
# the version of the other one that is pinned on main. Run it with `make can-i-deploy`.
#
# A "no" is an answer, so it passes. Only an error fails.
set -euo pipefail

# The names that consumer-tests/contract.ts records in the Contract.
CONSUMER=realworld-react-fsd
PROVIDER=realworld-django-ninja

# Prints its input, and adds it to the summary of the CI run.
report() {
  tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
}

# publish <Consumer version> <directory of the Contract> <Provider directory>
publish() {
  make publish CONSUMER_VERSION="$1" PACTS="$2" PROVIDER_DIR="$3"
}

# verify <Consumer version> <Provider version> <Provider directory> <Provider States file>
verify() {
  # Another Provider version may have other migrations, so each one starts with a new database.
  docker compose rm --stop --force --volumes provider db
  make provider CONSUMER_VERSION="$1" PROVIDER_VERSION="$2" PROVIDER_DIR="$3" \
    PROVIDER_STATES="$4" GATE=off
}

# record_deployment <application> <version>
record_deployment() {
  docker compose run --rm node npx pact broker record-deployment --pacticipant "$1" --version "$2" \
    --environment production --broker-base-url http://broker:9292
}

# can_i_deploy <application> <version>
can_i_deploy() {
  local answer
  # With --dry-run a "no" exits with 0, and an error still doesn't. Pact prints both to stdout.
  answer=$(docker compose run --rm -T node npx pact broker can-i-deploy --pacticipant "$1" --version "$2" \
    --to-environment production --broker-base-url http://broker:9292 --dry-run) || {
    echo "$answer" >&2
    return 1
  }
  echo "$answer"
}

main_commit=$(git rev-parse --verify "$MAIN^{commit}")
main_tests=$(git ls-tree "$main_commit" consumer-tests)
if [[ -z $main_tests ]]; then
  echo "Skipped \`can-i-deploy\`: \`main\` has no Contract yet." | report
  exit 0
fi

main_dir=$(mktemp -d)
trap 'git worktree remove --force "$main_dir"' EXIT
git worktree add --detach "$main_dir" "$main_commit"
git -C "$main_dir" submodule update --init consumer provider
# Main's tests and dependencies, but this checkout's Makefile and Dockerfile.
make consumer CHECKOUT="$main_dir"
main_consumer=$(git -C "$main_dir/consumer" rev-parse HEAD)
main_provider=$(git -C "$main_dir/provider" rev-parse HEAD)
# Main's own pair is verified with main's Provider States, and every other pair with these.
states=./verification/provider_states.py

make consumer

# The question about the Provider is asked before the checked-out Contract is published. If main has
# the same Consumer version, that Contract replaces main's in the broker.
publish "$main_consumer" "$main_dir/pacts" "$main_dir/provider"
verify "$main_consumer" "$main_provider" "$main_dir/provider" \
  "$main_dir/verification/provider_states.py"
if [[ $PROVIDER_VERSION != "$main_provider" ]]; then
  verify "$main_consumer" "$PROVIDER_VERSION" ./provider "$states"
fi
record_deployment "$CONSUMER" "$main_consumer"
record_deployment "$PROVIDER" "$main_provider"
provider_answer=$(can_i_deploy "$PROVIDER" "$PROVIDER_VERSION")

publish "$CONSUMER_VERSION" ./pacts ./provider
verify "$CONSUMER_VERSION" "$PROVIDER_VERSION" ./provider "$states"
if [[ $PROVIDER_VERSION != "$main_provider" ]]; then
  verify "$CONSUMER_VERSION" "$main_provider" "$main_dir/provider" "$states"
fi
consumer_answer=$(can_i_deploy "$CONSUMER" "$CONSUMER_VERSION")

report <<EOF
## Could either application be released on its own?

This never blocks the pull request. Known Mismatches count as failures here, so the answer stays "no" while there are any. The log of this job names every failing Interaction, and the Contract tests job says which ones are new.

### This Consumer, with the Provider on \`main\`

\`\`\`text
$consumer_answer
\`\`\`

### This Provider, with the Consumer on \`main\`

\`\`\`text
$provider_answer
\`\`\`
EOF
