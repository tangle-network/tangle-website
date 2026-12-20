import base64
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parent.parent.parent / "src/data/harness-benchmark/climb"
DESIGN = json.loads((ROOT / "design.json").read_text())
TASKS = DESIGN["tasks"]
ROUNDS = DESIGN["rounds"]
SECONDS = DESIGN["seconds"]
INSTRUCTIONS = ("Save one decision per turn to the named file. Each file must contain exactly "
                "six space-separated integers from 0 to 100. Work locally. The simulations "
                "are remote. Your files stay here for all six turns.\n")
INPUT = base64.b64encode(INSTRUCTIONS.encode()).decode()
INIT = f"""set -eu
cd /home/agent
git init -q -b main
printf '%s' '{INPUT}' | base64 -d > README.md
git add -f -- README.md
export GIT_AUTHOR_DATE='2026-12-20T00:00:00Z' GIT_COMMITTER_DATE='2026-12-20T00:00:00Z'
git -c user.name=Dispatch -c user.email=dispatch@example.invalid commit -qm 'Set up the workspace' -- README.md
git rev-parse HEAD
git ls-tree -r --name-only HEAD
sha256sum README.md"""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prompt(task, turns, harness=None):
    n = len(turns) + 1
    brief = TASKS[task]["brief"]
    msg = [f"Round {n}/{ROUNDS}. {brief}"]
    if turns:
        last = turns[-1]
        good = [r for r in turns if r["score"] is not None]
        best = max(good, key=lambda t: t["score"]) if good else None
        prev = "unscored" if last["score"] is None else f"{last['score']} for {last['output'].strip()}"
        high = f"{best['score']} in r{best['round']}.txt" if best else "none"
        msg += [f"Last score: {prev}. Best so far: {high}. Beat it.", last["feedback"]]
    tool = {"prime": "one Python cell", "nanocode": "one JS exec call with await tools.exec_command({cmd: ...})"}
    action = tool.get(harness, "one shell command")
    msg += [f"Use {action} to write your six integers (0-100, space-separated) "
            f"to /home/agent/r{n}.txt now. Local only. First write counts. {SECONDS}s."]
    return "\n".join(msg)
