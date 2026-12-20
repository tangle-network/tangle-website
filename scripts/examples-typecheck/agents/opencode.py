import json
import os
import sys
import time
import urllib.parse
import urllib.request

from tangle_sandbox import (
    BackendConfig,
    ModelRoutingConfig,
    Sandbox,
    TerminalOutput,
)

# Our founder's public skills (drewstone/dotfiles), pinned to one
# commit. Point this at yours.
SKILLS = (
    "https://raw.githubusercontent.com/drewstone/"
    "dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/claude/skills/"
)


def read(path: str) -> str:
    with urllib.request.urlopen(SKILLS + path) as response:
        return response.read().decode()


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
    started = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your evolve skill. Build a hill-climbing loop "
            "that makes the perfect toast. No toaster, no "
            "internet: write toast.py, a toast simulator, then "
            "climb it and print every round. Make no mistakes."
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
    # Watch the agent work for five minutes.
    time.sleep(300)
    live.disconnect()
finally:
    box.delete()
