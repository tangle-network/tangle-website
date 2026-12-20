#!/usr/bin/env python3
"""Owner-side calls the rehearsal needs that the CLI has no command for.

Runs on the operator's machine only, before the broadcast starts. The API key
comes from the environment (scripts/control/tkey.sh) and is never printed and
never sent into a box.

  api.py terminal <sandbox>                 create a 100x30 terminal, print its id
  api.py input <sandbox> <terminal> <text>  type text into it (\\n for Enter)
  api.py share <sandbox> <terminal> [ttl]   create a watch-only link, print JSON
  api.py revoke <link-id>                   revoke a watch link
  api.py links <sandbox>                    list watch links
"""
import json
import os
import sys
import urllib.error
import urllib.request
import uuid

BASE = os.environ.get("TANGLE_BASE_URL", "https://sandbox.tangle.tools")


def call(method, path, body=None):
    key = os.environ.get("TANGLE_API_KEY")
    if not key:
        sys.exit("TANGLE_API_KEY is not set; source scripts/control/tkey.sh first")
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + key)
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "rehearsal-control/1")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            text = r.read().decode()
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} -> HTTP {e.code}: {e.read().decode()[:600]}")
    return json.loads(text) if text else {}


def main(argv):
    cmd = argv[0]
    if cmd == "terminal":
        box = argv[1]
        out = call("POST", f"/v1/sandboxes/{box}/runtime/terminals",
                   {"name": "rehearsal", "shell": "/bin/bash", "cols": 100, "rows": 30})
        print(json.dumps(out))
    elif cmd == "input":
        box, term, text = argv[1], argv[2], argv[3].encode().decode("unicode_escape")
        print(json.dumps(call("POST", f"/v1/sandboxes/{box}/runtime/terminals/{term}/input",
                              {"data": text})))
    elif cmd == "share":
        box, term = argv[1], argv[2]
        ttl = int(argv[3]) if len(argv) > 3 else 6 * 3600
        out = call("POST", "/v1/watch-links", {
            "sandboxId": box, "sessionId": term, "incarnationId": str(uuid.uuid4()),
            "agent": "builder", "expiresInSeconds": ttl,
            "prompt": "/goal build a block-building game a stranger can play in a browser. "
                      "use only the packages listed. do not copy one. do not cheat",
        })
        print(json.dumps(out))
    elif cmd == "revoke":
        print(json.dumps(call("DELETE", f"/v1/watch-links/{argv[1]}")))
    elif cmd == "egress":
        # this month's metered data out for the named boxes only
        boxes = set(argv[1:])
        d = call("GET", "/v1/usage/egress").get("data", {})
        rows = [r for r in d.get("sandboxes", []) if r.get("sandboxId") in boxes]
        print(json.dumps({"month": d.get("month"), "plan": d.get("plan"), "rows": rows}))
    elif cmd == "links":
        print(json.dumps(call("GET", f"/v1/watch-links?sandboxId={argv[1]}")))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
