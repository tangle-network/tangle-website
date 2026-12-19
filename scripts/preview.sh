#!/usr/bin/env bash
# Look at a pushed commit before it merges. A gate host builds it (never this machine), runs check-frame.mjs as the
# production deploy does, and screenshots the named routes; the screenshots and frame.json come back to <out dir>.
#
#   scripts/preview.sh <full sha> <out dir> [route ...]        routes default to /
#
#   PREVIEW_WIDTHS=1440,390    widths to shoot (default 1440,390)
#   PREVIEW_VERIFY=1           run `pnpm verify` instead of `pnpm build`, so one gate also gives the merge check
#   PREVIEW_EDITOR=1           also run example-editor.test.mjs, the deploy's other browser check
#   PREVIEW_VIDEO=<selector>   also record <slug>-<width>.webm on each route that has it: scroll it into view, hold 12 s
#   PREVIEW_SECTIONS='name=<selector>@<ms>;...'  also shoot <slug>-<name>-<width>.png, each element held in view <ms>
#   PREVIEW_DIST=1             also bring back the built site as dist.tar.gz, to browse with any static server
#   PREVIEW_HOST=drew-gtr-pro  gate there instead of the Beelink auto places, when every Beelink holds it for pressure
#   PREVIEW_UI_BRAND=<sha>     build @tangle-network/ui from that tangle-network/brand commit and the site against it
#
# The gate merges the default branch into the commit first, as a pre-merge gate does. Out dir gets <slug>-<width>.png
# per route and width ("/" is home), manifest.json, frame/frame.json, preview.log, gate.log and gate.stdout. Exit: the
# gate's status (check-frame's red when the build passed), 2 when nothing came back.
set -euo pipefail
if [ $# -lt 2 ]; then sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; fi
sha=$1 out=$2; shift 2
[[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo "preview: give the full 40-character sha of a pushed commit, not '$sha'" >&2; exit 2; }
routes=$(IFS=,; echo "${*:-/}")
widths=${PREVIEW_WIDTHS:-1440,390}
mkdir -p "$out"

args=(--routes "$routes" --widths "$widths")
[ "${PREVIEW_VERIFY:-0}" != 1 ] || args+=(--verify)
[ "${PREVIEW_EDITOR:-0}" != 1 ] || args+=(--editor)
[ -z "${PREVIEW_VIDEO:-}" ] || args+=(--video "$PREVIEW_VIDEO")
[ -z "${PREVIEW_SECTIONS:-}" ] || args+=(--sections "$PREVIEW_SECTIONS")
[ "${PREVIEW_DIST:-0}" != 1 ] || args+=(--dist)
[ -z "${PREVIEW_UI_BRAND:-}" ] || args+=(--ui-brand "$PREVIEW_UI_BRAND")
# The run uses docker and deploy.yml's Playwright image, so it stays on a gate host unless the caller says otherwise.
export BEELINK_GATE_SANDBOX=${BEELINK_GATE_SANDBOX:-0}
export BEELINK_GATE_SANDBOX_REASON=${BEELINK_GATE_SANDBOX_REASON:-needs-host:runs the Playwright image under docker as deploy.yml does}
echo "preview: gating $sha for $routes at $widths px; about 5 minutes once a host admits it" >&2
set +e
beelink-gate "${PREVIEW_HOST:-auto}" https://github.com/tangle-network/tangle-website.git "$sha" -- bash scripts/preview-gate.sh "${args[@]}" \
  > "$out/gate.stdout" 2> >(tee "$out/gate.log" >&2)
status=$?
set -e

if ! grep -qx -- '----- preview payload end -----' "$out/gate.stdout"; then
  echo "preview: nothing came back (gate exit $status); read $out/gate.log" >&2
  exit $(( status ? status : 2 ))
fi
rm -rf "$out/shots" "$out/frame"
sed -n '/^----- preview payload begin -----$/,/^----- preview payload end -----$/{/^-----/d;p;}' "$out/gate.stdout" \
  | base64 --decode | tar -xzf - -C "$out"
# The screenshots sit directly in <out dir>; manifest.json beside them.
if [ -d "$out/shots" ]; then mv "$out"/shots/* "$out"/ && rmdir "$out/shots"; fi

python3 -I - "$out" "$status" <<'PY'
import json, os, sys
out, status = sys.argv[1], sys.argv[2]
try:
    frame = json.load(open(os.path.join(out, 'frame', 'frame.json')))
    routes = sorted({r['route'] for r in frame['results']})
    failed = sorted({f['route'] for f in frame['failures']})
    print(f"check:frame {'FAILED' if frame['failures'] else 'ok'}: {len(routes)} routes at {', '.join(map(str, frame['widths']))} px, "
          f"{len(frame['failures'])} failures on {len(failed)} routes")
    for f in frame['failures'][:20]:
        print(f"  {f['width']} {f['route']}: {f['message']}")
except (OSError, ValueError, KeyError) as error:
    print(f"check:frame did not finish: no frame.json ({error})")
try:
    for shot in json.load(open(os.path.join(out, 'manifest.json')))['shots']:
        where = os.path.join(out, shot['file']) if shot.get('file') else shot.get('error') or shot.get('note')
        print(f"{shot['width']:>5} {shot['route']:<28} {where}")
except (OSError, ValueError, KeyError) as error:
    print(f"no screenshots: {error}")
try:
    print(f"example editor test exit {open(os.path.join(out, 'editor-exit')).read().strip()} (log: {os.path.join(out, 'editor.log')})")
except OSError:
    pass
print(f"gate exit {status}")
PY
exit "$status"
