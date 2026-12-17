set -euo pipefail
command -v jq >/dev/null
id=$(tangle sandbox create --backend "claude-code" \
  --git-url https://github.com/tangle-network/sandbox-demo \
  --json | jq -er '.id')
trap 'tangle sandbox delete "$id" --force' EXIT

base=$(tangle exec "$id" 'git rev-parse HEAD')
[[ $base =~ ^[a-f0-9]{40}$ ]]
tangle agent prompt "$id" \
  'Fix the failing npm tests. Edit only existing files in packages/.' --stream

# Test just the patch against the original tests.
patch=$(tangle exec "$id" "base=$base"'
set -e
dir=$(mktemp -d)
git diff --binary $base -- packages > "$dir/fix.patch"
git worktree add -q --detach "$dir/check" $base
cd "$dir/check"
git apply --whitespace=nowarn ../fix.patch
npm test >../tests.log 2>&1 || { cat ../tests.log; exit 1; }
echo "$dir/fix.patch"
')

tangle fs download "$id" "$patch" "fix-$id.patch"
