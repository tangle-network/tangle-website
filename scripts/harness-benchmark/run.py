"""python3 run.py codex-a schedule   or   python3 run.py fleet"""
import os
import sys
import time
from pathlib import Path
from tangle_sandbox import Sandbox

from campaign import clean, run
from collect import measure
from routes import plan, qualify


def climb(box, task, watch, route):
    last = None
    for n in range(1, 5):
        last = measure(box, task, n, last, clean, watch, route)
        yield last


if __name__ == "__main__":
    waves = plan(sys.argv[1:])
    out = Path(f"dispatch-{time.time_ns()}")
    out.mkdir(mode=0o700)
    key = os.environ["TANGLE_API_KEY"]
    with Sandbox(api_key=key, base_url="https://sandbox.tangle.tools") as api:
        references, receipts = qualify(api, waves, out)
    for jobs in waves:
        run(jobs, references, receipts, out, key, climb)
