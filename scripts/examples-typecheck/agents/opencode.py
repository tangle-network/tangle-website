import json
import os
import sys
import time
from pathlib import Path
from urllib.parse import urlencode

from tangle_sandbox import (
    BackendConfig,
    ModelRoutingConfig,
    Sandbox,
    TerminalOutput,
)

# Put the skills you want to send in ./skills, or set SKILLS_DIR.
SKILLS = Path(os.environ.get("SKILLS_DIR", "skills"))


def read(path: str) -> str:
    return (SKILLS / path).read_text(encoding="utf-8")


profile = {
    "name": "toast-climber",
    "harness": "opencode",
    "model": {"default": "zai-coding-plan/glm-5.4"},
    "resources": {
        "skills": [
            {"kind": "inline", "name": name, "content": read(f"{name}/SKILL.md")}
            for name in ["evolve", "be-ambitious"]
        ]
    },
}
# The GLM Coding Plan login, stored as a sandbox secret.
glm = json.loads(os.environ["GLM_LOGIN"])
box = Sandbox().create(
    max_spend_usd=0.1,
    max_lifetime_seconds=900,
    secrets=[glm["apiKeyEnv"]],
    backend=BackendConfig(
        type="opencode",
        profile=profile,
        model=ModelRoutingConfig(
            model="zai-coding-plan/glm-5.4",
            api_key_env=glm["apiKeyEnv"],
            base_url=glm["baseUrl"],
        ),
    ),
)
try:
    tui = box.session().interactive()
    session = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your evolve skill. Build a hill-climbing loop "
            "that makes the perfect toast. No toaster, no "
            "internet: write toast.py, a toast simulator, then "
            "climb it and print every round. Make no mistakes."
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

    def show(out: TerminalOutput) -> None:
        sys.stdout.buffer.write(out.data)
        sys.stdout.flush()

    live = tui.attach(cols=120, rows=32, on_output=show)
    # Watch the agent work for five minutes.
    time.sleep(300)
    live.disconnect()
finally:
    box.delete()
