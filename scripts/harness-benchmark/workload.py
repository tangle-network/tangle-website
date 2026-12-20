import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TASKS = {t["id"]: t for t in json.loads((ROOT / "tasks.json").read_text())}
INPUTS = (ROOT / "inputs.py").read_bytes()
INIT = f"""set -eu
cd /home/agent
git init -q -b main
printf '%s' '{base64.b64encode(INPUTS).decode()}' | base64 -d > inputs.py
git add -f -- inputs.py
export GIT_AUTHOR_DATE='2026-12-20T00:00:00Z' GIT_COMMITTER_DATE='2026-12-20T00:00:00Z'
git -c user.name=Dispatch -c user.email=dispatch@example.invalid commit -qm 'Fix the workload' -- inputs.py
git rev-parse HEAD
git ls-tree -r --name-only HEAD"""


def prompt(task, n, last):
    msg = f"Round {n} of 4. {TASKS[task]['prompt']} "
    if last:
        if last["score"] is not None:
            msg += f"Your last score was {last['score']} {TASKS[task]['unit']} in r{n-1}.json. Try to beat it. Lower is better. "
        else:
            msg += f"Last round had no score. {last['reason']}. Repair it. "
    field = {"schedule": "jobs", "pack": "jobs", "tour": "points", "wire": "edges", "depots": "points"}[task]
    required = ("four distinct site indices from 0 to 79" if task == "depots"
                else "a permutation of the indices 0 to 79, each once,")
    return msg + (
        f"Choose your own algorithm. Submit {required} "
        "as a flat JSON array. Use a shell command of this form, replacing ... with Python "
        "that computes a list named order.\n"
        f"cd /home/agent && python3 -c 'from inputs import {field}; ...; print(order)' > r{n}.json\n"
        "Use local files only. Leave inputs.py unchanged. First nonempty file is final. "
        "Limit 4096 bytes. Finish within 90 seconds, including computation."
    )
