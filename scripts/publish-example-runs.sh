#!/usr/bin/env bash
# Publishes what the scheduled "record" job re-recorded (collect-status.yml): one pull request limited to
# src/data/runs, checked with pnpm verify (the merge gate's command), merged at its exact head once the repository's
# reviewer approves it, as publish-status-history.sh does. A GITHUB_TOKEN merge does not start deploy.yml; the next
# six-hourly collect job deploys master.
set -Eeuo pipefail

readonly RUNS='src/data/runs'
BRANCH="automation/example-runs-$(date -u +%Y%m%d)"
readonly BRANCH
readonly TITLE='chore(runs): re-record example runs before the 30-day limit'
readonly REPOSITORY="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
readonly APPROVAL_TIMEOUT_SECONDS="${RUNS_APPROVAL_TIMEOUT_SECONDS:-600}"

die() { echo "example runs publication failed: $*" >&2; exit 1; }

[[ -n "$(git status --porcelain -- "$RUNS")" ]] || { echo 'No re-recorded runs to publish'; exit 0; }
outside="$(git status --porcelain | grep -v -E "^.. ${RUNS}/" || true)"
[[ -z "$outside" ]] || die "changes outside ${RUNS}: ${outside}"

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git switch --create "$BRANCH"
git add "$RUNS"
git commit --quiet -m "$TITLE"

pnpm install --frozen-lockfile
pnpm verify

git push --set-upstream origin "$BRANCH"
pr_url="$(gh pr create --repo "$REPOSITORY" --base master --head "$BRANCH" --title "$TITLE" \
  --body $'Scheduled re-record of the home page example runs that were 14 or more days old, missing, changed or failed (`scripts/record-examples.mts --due 14`).\n\nThe job restricts this pull request to `src/data/runs`, ran `pnpm verify` on it, and merges it at this exact commit once the repository reviewer approves.')"
pr_number="$(gh pr view "$pr_url" --repo "$REPOSITORY" --json number --jq '.number')"
head_sha="$(git rev-parse HEAD)"

# An older scheduled pull request that never merged is replaced by this one.
for older in $(gh pr list --repo "$REPOSITORY" --state open --base master --json number,headRefName \
  --jq ".[] | select(.headRefName | startswith(\"automation/example-runs-\")) | select(.number != ${pr_number}) | .number"); do
  gh pr close "$older" --repo "$REPOSITORY" --delete-branch --comment "Superseded by #${pr_number}."
done

deadline=$((SECONDS + APPROVAL_TIMEOUT_SECONDS))
while (( SECONDS < deadline )); do
  approvals="$(gh api "repos/${REPOSITORY}/pulls/${pr_number}/reviews?per_page=100" \
    --jq "[.[] | select(.user.login == \"tangletools\" and .state == \"APPROVED\" and .commit_id == \"${head_sha}\")] | length")"
  [[ "$approvals" =~ ^[0-9]+$ ]] || die 'GitHub returned an invalid approval count'
  if (( approvals > 0 )); then
    gh pr merge "$pr_number" --repo "$REPOSITORY" --squash --match-head-commit "$head_sha" --subject "$TITLE"
    echo "Merged #${pr_number} at ${head_sha}"
    exit 0
  fi
  echo "Waiting for the reviewer to approve #${pr_number} at ${head_sha}"
  sleep 10
done
die "#${pr_number} was not approved within ${APPROVAL_TIMEOUT_SECONDS}s; it stays open at ${pr_url}"
