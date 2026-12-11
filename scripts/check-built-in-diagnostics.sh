#!/usr/bin/env bash
#
# Fails when what the language service produces on the test fixtures differs from
# the merge base's in a way the change does not declare.
#
#   scripts/check-built-in-diagnostics.sh [base ref, default origin/main]
#
# Built-in diagnostics change only on purpose. A refactor, a rename or a move of
# the rules engine must leave every diagnostic of every fixture as it was; a change
# meant to alter them adds an expected-delta entry under
# packages/api-languageservice/test/expected-diagnostic-deltas/ that lists exactly
# what changes, and the entry is reviewed with the change.
#
# The merge base is checked out in a worktree, installed and built on its own, so
# a dependency bump in the change shows up as the difference it makes. Both builds
# are snapshotted by this change's snapshot script over this change's fixtures, so
# a new fixture is compared too and only the code differs. A fixture the change
# edits or deletes is also snapshotted in the merge base's version, with both
# builds, so editing a fixture cannot hide what a rule change does to it; an
# edited custom-metadata.js stands for the fixtures beside it. The snapshot of
# the change also prints what the fixtures exercise, and fails when they no
# longer take every branch of rule processing it counts.
#
# Entries are append-only: the check counts the entries the change adds, and
# fails when it edits, renames or removes an existing one.

set -euo pipefail

root="$(git rev-parse --show-toplevel)"
cd "$root"

package_dir=packages/api-languageservice
fixtures_dir="$package_dir/test/fixtures"
deltas_dir="$package_dir/test/expected-diagnostic-deltas"
output_dir="$package_dir/temp/built-in-diagnostics"
base_dir="${DIAGNOSTICS_BASE_DIR:-$root/.diagnostics-base}"
snapshot="$package_dir/scripts/diagnostics-snapshot.mjs"

base_ref="${1:-origin/main}"
if ! base_sha="$(git merge-base "$base_ref" HEAD)"; then
  echo "no merge base between $base_ref and HEAD: is $base_ref fetched, with enough history?" >&2
  exit 1
fi
head_state="$(git rev-parse HEAD)"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  head_state="$head_state with uncommitted changes"
fi
echo "merge base: $base_sha ($base_ref); head: $head_state"

changed_entries="$(git diff --no-renames --name-only --diff-filter=a "$base_sha" -- "$deltas_dir/*.json")"
if [ -n "$changed_entries" ]; then
  echo "existing expected-delta entries were edited or removed; add a new entry instead:" >&2
  echo "$changed_entries" >&2
  exit 1
fi
expected_arguments=()
while IFS= read -r entry; do
  if [ -n "$entry" ]; then
    expected_arguments+=(--expected "$entry")
  fi
done < <(
  {
    git diff --no-renames --name-only --diff-filter=A "$base_sha" -- "$deltas_dir/*.json"
    git ls-files --others --exclude-standard -- "$deltas_dir/*.json"
  } | sort -u
)

if [ -e "$base_dir" ]; then
  echo "$base_dir already exists; if a previous run left it, remove it with: git worktree remove --force $base_dir" >&2
  exit 1
fi
remove_base_worktree() {
  if [ -d "$base_dir" ]; then
    git worktree remove --force "$base_dir"
  fi
}
trap remove_base_worktree EXIT
git worktree add --detach "$base_dir" "$base_sha" > /dev/null

echo "building the merge base"
(
  cd "$base_dir"
  npm ci --engine-strict=false --ignore-scripts --no-audit --no-fund --loglevel=error
  npm run build:es --workspace @speclynx/api-languageservice > /dev/null
)
echo "building the change"
npm run build:es --workspace @speclynx/api-languageservice > /dev/null

mkdir -p "$output_dir"
node "$snapshot" --package "$base_dir/$package_dir" --fixtures "$fixtures_dir" \
  --output "$output_dir/base.jsonl"
node "$snapshot" --package "$package_dir" --fixtures "$fixtures_dir" \
  --output "$output_dir/head.jsonl" --coverage "$output_dir/coverage.json"

git diff --no-renames --name-only --diff-filter=MDT "$base_sha" -- "$fixtures_dir" \
  | sed "s|^$fixtures_dir/||" > "$output_dir/edited-fixtures.txt"
if [ -s "$output_dir/edited-fixtures.txt" ]; then
  echo "also comparing the merge base's version of $(wc -l < "$output_dir/edited-fixtures.txt") edited or deleted fixtures"
  for side in base head; do
    side_package="$package_dir"
    if [ "$side" = base ]; then side_package="$base_dir/$package_dir"; fi
    node "$snapshot" --package "$side_package" --fixtures "$base_dir/$fixtures_dir" \
      --only "$output_dir/edited-fixtures.txt" --prefix "merge base's version of " \
      --output "$output_dir/$side-edited.jsonl"
    cat "$output_dir/$side-edited.jsonl" >> "$output_dir/$side.jsonl"
  done
fi

node "$package_dir/scripts/diagnostics-compare.mjs" \
  "$output_dir/base.jsonl" "$output_dir/head.jsonl" \
  ${expected_arguments[@]+"${expected_arguments[@]}"} \
  --write-observed "$output_dir/observed-delta.json"
