#!/usr/bin/env bash
# The gate-host half of scripts/preview.sh: build this checkout, run check-frame.mjs exactly as deploy.yml does (in its
# Playwright image, against astro preview), shoot the named routes with preview-shots.mjs, and write the results to
# stdout as one base64 tar.gz between marker lines. Everything else goes to stderr, so stdout carries only the payload.
#
#   bash scripts/preview-gate.sh [--routes /,/cli/] [--widths 1440,390] [--verify] [--editor] [--video <css selector>]
#                                [--sections <name=selector@ms;...>] [--dist] [--ui-brand <brand sha>]
#
# --verify runs `pnpm verify` (the deploy's pre-deploy checks) instead of `pnpm build`. --editor also runs
# example-editor.test.mjs, the deploy's other browser check, after the screenshots so its red never costs them. --sections
# shoots named elements mid-play (preview-shots.mjs). --dist also returns the built site as dist.tar.gz. --ui-brand builds
# @tangle-network/ui from that commit of tangle-network/brand, runs its story tests (ui-tests.log comes back) and builds the
# site against it, so a component change is seen on the site before it is published. Exit: the
# build's status when it fails; else check-frame's; else the editor test's; else preview-shots'.
set -uo pipefail
routes=/ widths=1440,390 build=build editor=0 video= sections= dist=0 ui_brand=
while [ $# -gt 0 ]; do
  case $1 in
    --routes) routes=$2; shift 2 ;;
    --widths) widths=$2; shift 2 ;;
    --verify) build=verify; shift ;;
    --editor) editor=1; shift ;;
    --video) video=$2; shift 2 ;;
    --sections) sections=$2; shift 2 ;;
    --dist) dist=1; shift ;;
    --ui-brand) ui_brand=$2; shift 2 ;;
    *) echo "preview-gate: unknown argument $1" >&2; exit 2 ;;
  esac
done
exec 3>&1 1>&2

out=$(mktemp -d "${TMPDIR:-/tmp}/preview.XXXXXX")
if [ -n "$ui_brand" ]; then
  brand=$(mktemp -d "${TMPDIR:-/tmp}/brand.XXXXXX")
  echo "preview-gate: building @tangle-network/ui from brand $ui_brand"
  git clone --quiet https://github.com/tangle-network/brand.git "$brand" && git -C "$brand" checkout --quiet "$ui_brand" || exit $?
  (cd "$brand" && pnpm install --frozen-lockfile --reporter=silent && pnpm --filter @tangle-network/brand build >/dev/null \
    && pnpm --filter @tangle-network/ui build >/dev/null) || exit $?
  (cd "$brand" && npx vitest run packages/ui/src/story) > "$out/ui-tests.log" 2>&1; echo $? > "$out/ui-tests-exit"
  tail -n 12 "$out/ui-tests.log"
  (cd "$brand/packages/ui" && pnpm pack --pack-destination "$brand" >/dev/null) || exit $?
  pnpm add "@tangle-network/ui@file:$(ls "$brand"/tangle-network-ui-*.tgz)" || exit $?
fi

TANGLE_BUILD_REVISION=$(git rev-parse HEAD); export TANGLE_BUILD_REVISION
echo "preview-gate: pnpm $build at $TANGLE_BUILD_REVISION"
pnpm "$build" || exit $?

# The Playwright package must match the image's version; check:examples installs it, a plain build does not.
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
installed=$(node -p 'try { require("./scripts/examples-typecheck/node_modules/playwright/package.json").version } catch { "" }')
if [ "$installed" != "$version" ]; then
  (cd scripts/examples-typecheck && npm ci --no-audit --no-fund --loglevel=error) || exit $?
fi

mounts=(-v "$PWD:/repo" -v "$out:/out")
# Under pnpm's global virtual store node_modules links into a store outside the checkout; the container needs it too,
# at the same path and read-only (the gate's docker socket refuses it writable).
astro=$(readlink -f node_modules/astro)
case $astro in
  "$PWD"/*) ;;
  */links/*) store=${astro%%/links/*}; mounts+=(-v "$store:$store:ro") ;;
  *) echo "preview-gate: node_modules/astro resolves outside the checkout to $astro; the container may not find it" ;;
esac

# deploy.yml's step "Check example editor and site frame before deployment", with check-frame's FRAME_OUT, then the
# screenshots against the same preview. It runs as the gate's user, so nothing in the checkout or temp dir is root's.
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  "${mounts[@]}" -w /repo \
  -e FRAME_OUT=/out/frame -e TANGLE_BUILD_REVISION -e EDITOR_EVIDENCE_DIR=/out/editor -e PREVIEW_EDITOR="$editor" \
  -e PREVIEW_ROUTES="$routes" -e PREVIEW_WIDTHS="$widths" -e PREVIEW_OUT=/out/shots -e PREVIEW_VIDEO="$video" -e PREVIEW_SECTIONS="$sections" \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    set -u
    ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/out/preview.log 2>&1 &
    preview_pid=$!
    trap '\''kill "$preview_pid" 2>/dev/null || true'\'' EXIT
    node scripts/check-frame.mjs; frame=$?
    echo "$frame" > /out/frame-exit
    node scripts/preview-shots.mjs; shots=$?
    editor=0
    if [ "$PREVIEW_EDITOR" = 1 ]; then
      mkdir -p /out/editor
      node scripts/example-editor.test.mjs >/out/editor.log 2>&1; editor=$?
      echo "$editor" > /out/editor-exit
      tail -n 60 /out/editor.log >&2
    fi
    [ "$frame" = 0 ] || exit "$frame"
    [ "$editor" = 0 ] || exit "$editor"
    exit "$shots"
  '
status=$?

# The built site, to browse on another machine with any static server.
[ "$dist" != 1 ] || tar -czf "$out/dist.tar.gz" dist
items=()
for item in shots frame frame-exit preview.log editor-exit editor.log dist.tar.gz ui-tests.log ui-tests-exit; do [ -e "$out/$item" ] && items+=("$item"); done
if [ ${#items[@]} -gt 0 ]; then
  echo '----- preview payload begin -----' >&3
  tar -C "$out" -czf - "${items[@]}" | base64 -w 76 >&3
  echo '----- preview payload end -----' >&3
fi
rm -rf "$out"
exit "$status"
