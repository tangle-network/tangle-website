import json
import os
import sys
import time
from pathlib import Path
from urllib.parse import urlencode

from tangle_sandbox import (
    BackendConfig,
    CliAuthReference,
    ModelRoutingConfig,
    Sandbox,
    TerminalOutput,
)

# Put the skills you want to send in ./skills, or set SKILLS_DIR.
SKILLS = Path(os.environ.get("SKILLS_DIR", "skills"))


def read(path: str) -> str:
    return (SKILLS / path).read_text(encoding="utf-8")


CASES = "harden/references/adversarial-cases.md"
profile = {
    "name": "time-machine-hardener",
    "harness": "codex",
    "model": {"default": "gpt-6.2-astra"},
    "resources": {
        "instructions": (
            "Use Python's standard library. Keep the simulator "
            "under 20 lines. Run each trip separately. Use "
            "report.md for the skill log. This sandbox has no "
            "external logging tools."
        ),
        "skills": [
            {"kind": "inline", "name": name, "content": read(f"{name}/SKILL.md")}
            for name in ["harden", "be-ambitious"]
        ],
        "files": [
            {
                "path": f".codex/skills/{CASES}",
                "resource": {"kind": "inline", "name": CASES, "content": read(CASES)},
            }
        ],
    },
}
# A ChatGPT plan login for Codex, stored as a sandbox secret.
login = json.loads(os.environ["CODEX_LOGIN"])
box = Sandbox().create(
    max_spend_usd=0.1,
    max_lifetime_seconds=900,
    secrets=[login["secretEnv"]],
    backend=BackendConfig(
        type="codex",
        profile=profile,
        model=ModelRoutingConfig(
            cli_auth=CliAuthReference(
                account=login["account"],
                secret_env=login["secretEnv"],
                format=login["format"],
            )
        ),
    ),
)
try:
    repo = box.exec("git init -q -b main")
    if repo.exit_code:
        raise RuntimeError(repo.stderr)

    tui = box.session().interactive()
    session = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your harden skill. Ship time travel behind a "
            "feature flag. In Python, try a trip with it off, visit "
            "1955 with it on, then try to erase Grandpa. No "
            "paradoxes on main."
        ),
    )
    # The account that started the sandbox can watch here.
    target = urlencode({
        "interactive": session.ref["run"]["sessionId"],
        "incarnationId": session.ref["incarnationId"],
    })
    print(
        "Watch it live: https://sandbox.tangle.tools/dashboard/"
        f"sandbox/{box.id}?{target}",
        flush=True,
    )

    def show(out: TerminalOutput) -> None:
        sys.stdout.buffer.write(out.data)
        sys.stdout.flush()

    live = tui.attach(cols=120, rows=32, on_output=show)
    time.sleep(100)
    live.disconnect()
finally:
    box.delete()
