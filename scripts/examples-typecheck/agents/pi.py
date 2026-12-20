import json
import os
import sys
import time
from pathlib import Path
from urllib.parse import urlencode

from tangle_sandbox import (
    BackendConfig,
    GitConfig,
    ModelRoutingConfig,
    Sandbox,
    TerminalOutput,
)

# Put the skills you want to send in ./skills, or set SKILLS_DIR.
SKILLS = Path(os.environ.get("SKILLS_DIR", "skills"))


def read(path: str) -> str:
    return (SKILLS / path).read_text(encoding="utf-8")


profile = {
    "name": "pi-be-ambitious-camera",
    "harness": "pi",
    "model": {"default": "glm-5.4"},
    "prompt": {
        "instructions": [
            (
                "You run unattended in a demo sandbox and nobody "
                "will answer questions. When a skill says to stop, "
                "ask, or offer to run, choose the strongest option "
                "yourself and carry it out: build it as real files "
                "in this repo and run them. Never ask the user to "
                "pick."
            ),
            (
                "Work in small visible steps: keep each note between "
                "actions under three lines, then run a command or "
                "write a file. Run code early and often, and show "
                "the result."
            ),
        ]
    },
    "resources": {
        "skills": [
            {
                "kind": "inline",
                "name": "be-ambitious",
                "content": read("be-ambitious/SKILL.md"),
            }
        ],
        "files": [
            {
                "path": ".pi/settings.json",
                "resource": {
                    "kind": "inline",
                    "name": "settings.json",
                    "content": '{"hideThinkingBlock": true}\n',
                },
            }
        ],
    },
}
# The GLM Coding Plan login, stored as a sandbox secret.
glm = json.loads(os.environ["GLM_LOGIN"])
box = Sandbox().create(
    max_spend_usd=0.1,
    max_lifetime_seconds=900,
    secrets=[glm["apiKeyEnv"]],
    git=GitConfig(url="https://github.com/tangle-network/sandbox-demo"),
    backend=BackendConfig(
        type="pi",
        profile=profile,
        model=ModelRoutingConfig(
            model="glm-5.4", api_key_env=glm["apiKeyEnv"], base_url=glm["baseUrl"]
        ),
    ),
)
try:
    tui = box.session().interactive()
    session = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your be-ambitious skill. Center a div. Prove it "
            "to the pixel. Make no mistakes."
        ),
    )
    # Open this link to watch the agent's terminal live.
    target = urlencode({
        "interactive": session.ref["run"]["sessionId"],
        "incarnationId": session.ref["incarnationId"],
    })
    print(
        "Watch it live: https://sandbox.tangle.tools/dashboard/"
        f"sandbox/{box.id}?{target}",
        flush=True,
    )
    trusted = False

    def show(out: TerminalOutput) -> None:
        global trusted
        sys.stdout.buffer.write(out.data)
        sys.stdout.flush()
        # Pi asks once whether to trust the repository: Enter trusts it.
        if not trusted and b"Trust project folder?" in out.data:
            trusted = True
            time.sleep(1.5)
            live.write("\r")

    live = tui.attach(cols=120, rows=32, on_output=show)
    # Watch the agent work for five minutes.
    time.sleep(300)
    live.disconnect()
finally:
    box.delete()
