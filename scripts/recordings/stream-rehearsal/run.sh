#!/usr/bin/env bash
# Private stream rehearsal on Tangle Sandbox: a scripted agent terminal, a
# self-playing demo and the top/bottom bars, captured by a broadcast box into
# a recorded file. Nothing is sent to any platform.
#
#   run.sh up <devops-checkout>   create the three boxes, start everything; prints box ids
#   run.sh down                   stop, build rehearsal.mp4, download it, delete the boxes
#
# Needs: the tangle CLI with a stored login, python3. Box ids are kept in
# ./rehearsal.env. No credential is sent into any box.
# These are the commands of the 20 Dec 2026 run collected into one file; the
# whole script has not been run start to finish as one piece.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
STATE=${STATE:-$PWD/rehearsal.env}
LIFE=${LIFE:-2h}
id_of() { python3 -I -c 'import json,sys;print(json.load(sys.stdin)["id"])'; }

up() {
  local devops=$1/servers/stream-broadcast
  B=$(tangle sandbox create --json --name stream-broadcast --size medium --disk 20 --privilege rootless \
      --runtime firecracker --lifetime "$LIFE" --idle-timeout "$LIFE" | id_of)
  P=$(tangle sandbox create --json --name stream-publisher --cpu 1 --memory 1024 --disk 5 \
      --lifetime "$LIFE" --idle-timeout "$LIFE" | id_of)
  T=$(tangle sandbox create --json --name stream-terminal --size nano \
      --lifetime "$LIFE" --idle-timeout "$LIFE" | id_of)
  printf 'B=%s\nP=%s\nT=%s\n' "$B" "$P" "$T" >"$STATE"
  echo "boxes: broadcast $B publisher $P terminal $T"

  # broadcast box: Debian chromium, ffmpeg (with x11grab) and Xvfb
  tangle fs upload -r "$B" "$devops" /home/agent/bc
  tangle process spawn "$B" "bash -c 'bash /home/agent/bc/setup-box.sh > /tmp/setup.log 2>&1'"

  # publisher box: demo, bars, timeline (port 8080 is taken inside the image)
  tangle fs upload -r "$P" "$HERE/publisher" /home/agent/pub
  tangle process spawn "$P" "node /home/agent/pub/server.mjs" --cwd /home/agent/pub --env PORT=8090
  PUB=$(tangle sandbox expose "$P" --port 8090 --json | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["url"])')

  # terminal box: session script and its read-only view (xterm.js from the npm registry)
  tangle fs upload "$T" "$HERE/session.py" /home/agent/session.py
  tangle fs upload "$T" "$HERE/view.mjs" /home/agent/view.mjs
  tangle exec "$T" 'mkdir -p /home/agent/xterm && cd /home/agent/xterm && npm pack @xterm/xterm@5.5.0 --silent && tar xzf xterm-xterm-5.5.0.tgz'
  tangle process spawn "$T" "node /home/agent/view.mjs" --cwd /home/agent
  VIEW=$(tangle sandbox expose "$T" --port 8091 --json | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["url"])')
  printf 'PUB=%s\nVIEW=%s\n' "$PUB" "$VIEW" >>"$STATE"

  tangle sandbox egress "$B" --allow-domain "${PUB#https://}" "${VIEW#https://}"

  echo "waiting for the broadcast box setup"
  until tangle exec "$B" 'grep -q "x11grab ok" /tmp/setup.log' >/dev/null 2>&1; do sleep 10; done

  T0=$(( $(date +%s) + 90 ))
  python3 -I "$HERE/session.py" timeline "$T0" >"$HERE/publisher/timeline.json"
  tangle fs upload "$P" "$HERE/publisher/timeline.json" /home/agent/pub/timeline.json
  tangle process spawn "$T" "bash -c 'env -i HOME=/home/agent PATH=/nix/profile/bin:/usr/bin:/bin TERM=xterm-256color LANG=C.UTF-8 HTTPS_PROXY=\$HTTPS_PROXY HTTP_PROXY=\$HTTP_PROXY python3 -u /home/agent/session.py play $T0 > /tmp/session.out 2>&1'"
  tangle exec "$B" "mkdir -p /home/agent/rh/run && printf 'WATCH_HEADER=0\nWATCH_ZOOM=1\n' > /home/agent/rh/run/layout"
  tangle process spawn "$B" "bash /home/agent/bc/broadcast.sh start '$VIEW/?fs=15.5&cols=80&rows=28' $PUB"
  tangle process spawn "$B" "node /home/agent/bc/page-text.mjs /home/agent/rh/logs 9222"
  echo "T0=$T0" >>"$STATE"
  echo "running; session starts at $T0. Drills: tangle process spawn $B \"bash /home/agent/bc/drills.sh <kill-at> <encoder-kill-at>\""
}

down() {
  . "$STATE"
  tangle exec "$B" 'bash /home/agent/bc/broadcast.sh stop' || true
  tangle exec "$B" 'cd /home/agent/rh && /usr/bin/ffmpeg -v error -y -f concat -safe 0 -i air/aired.txt -c copy -movflags +faststart rehearsal.mp4' \
    --timeout 600000
  tangle process spawn "$B" "bash -c 'bash /home/agent/bc/evidence.sh > /home/agent/rh/logs/evidence.log 2>&1'"
  until tangle exec "$B" 'grep -q evidence-done /home/agent/rh/logs/evidence.log' >/dev/null 2>&1; do sleep 15; done
  tangle fs download "$B" /home/agent/rh/rehearsal-cut-10min.mp4 rehearsal.mp4
  tangle fs download "$B" /home/agent/rh/rehearsal-full-small.mp4 rehearsal-full-small.mp4
  tangle exec "$B" 'cd /home/agent/rh && tar cf frames.tar frames logs'
  tangle fs download "$B" /home/agent/rh/frames.tar frames.tar
  for b in "$B" "$P" "$T"; do tangle sandbox delete "$b" --force; done
}

case ${1:-} in
  up) up "${2:?devops checkout}" ;;
  down) down ;;
  *) sed -n 2,13p "$0" ;;
esac
