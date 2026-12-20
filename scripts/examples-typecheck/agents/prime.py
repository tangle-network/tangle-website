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

SKILLS = (
    "https://raw.githubusercontent.com/drewstone/"
    "dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/claude/skills/"
)


def read(path: str) -> str:
    with urllib.request.urlopen(SKILLS + path) as response:
        return response.read().decode()


profile = {
    "name": "microwave-debugger",
    "harness": "prime",
    "model": {"default": "glm-5.4"},
    "resources": {
        "instructions": (
            "The prompt is the whole program. Use your Python "
            "notebook. Say what you are checking before each cell. "
            "Count ticks in code. Report both traces and the diff "
            "in chat as your skill log."
        ),
        "skills": [
            {"kind": "inline", "name": name, "content": read(f"{name}/SKILL.md")}
            for name in ["diagnose", "be-ambitious"]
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
        type="prime",
        profile=profile,
        model=ModelRoutingConfig(
            model="glm-5.4",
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
            "Use your diagnose skill. Fix the halting problem in my "
            "microwave. Start at t = 60, then while t != 0: t -= 7. "
            "My burrito has been cooking since 1998. Run 12 ticks, "
            "fix one line and stop at zero."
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
