import json
import os
import sys
import time
import urllib.parse
import urllib.request

from tangle_sandbox import (
    BackendConfig,
    CliAuthReference,
    ModelRoutingConfig,
    Sandbox,
    TerminalOutput,
)

SKILLS = (
    "https://raw.githubusercontent.com/drewstone/"
    "dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/claude/skills/"
)


def read(path: str) -> str:
    with urllib.request.urlopen(SKILLS + path) as response:
        return response.read().decode()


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
    started = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your harden skill. Ship time travel behind a "
            "feature flag. In Python, try a trip with it off, visit "
            "1955 with it on, then try to erase Grandpa. No "
            "paradoxes on main."
        ),
    )
    # Open this exact terminal, even if the session has been restarted.
    target = urllib.parse.urlencode({
        "interactive": started.ref["run"]["sessionId"],
        "incarnationId": started.ref["incarnationId"],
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
