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


# Hermes reads skills as files in its workspace.
FILES = [
    "tdd/SKILL.md",
    "be-ambitious/SKILL.md",
    "be-ambitious/references/orthogonal-moves.md",
]
profile = {
    "name": "hermes-tdd",
    "harness": "hermes",
    "resources": {
        "files": [
            {
                "path": f"skills/{path}",
                "resource": {"kind": "inline", "name": path, "content": read(path)},
            }
            for path in FILES
        ],
        "instructions": (
            "Your skills are installed in this workspace under "
            "./skills/<name>/SKILL.md (available: tdd, "
            "be-ambitious). When the user says \"use your <name> "
            "skill\", first open ./skills/<name>/SKILL.md with "
            "your file tool, say in one line that you are using "
            "it, and follow it. Links inside a skill to "
            "../<other>/SKILL.md point at "
            "./skills/<other>/SKILL.md. There is no internet in "
            "this sandbox: never search the web or install "
            "packages; use the Python standard library."
        ),
    },
}
# The GLM Coding Plan login, stored as a sandbox secret.
glm = json.loads(os.environ["GLM_LOGIN"])
box = Sandbox().create(
    max_spend_usd=0.1,
    max_lifetime_seconds=900,
    secrets=[glm["apiKeyEnv"]],
    backend=BackendConfig(
        type="hermes",
        profile=profile,
        model=ModelRoutingConfig(
            provider="zai-coding-plan",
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
            "Use your tdd skill. Find the last digit of pi. "
            "Write the failing test first. No rush, the computer "
            "is yours, but there is no internet. If the test "
            "can't go green, build the best pi digit machine you "
            "can and run it."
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
    screen = ""

    def show(out: TerminalOutput) -> None:
        global screen
        sys.stdout.buffer.write(out.data)
        sys.stdout.flush()
        screen = (screen + out.data.decode(errors="ignore"))[-4000:]
        # Hermes asks before it runs a script: allow it for this session.
        if "Allow for this session" in screen:
            screen = ""
            time.sleep(1.5)
            live.write("\x1b[B")  # Down
            time.sleep(0.4)
            live.write("\r")  # Enter

    live = tui.attach(cols=120, rows=32, on_output=show)
    # Watch the agent work for five minutes.
    time.sleep(300)
    live.disconnect()
finally:
    box.delete()
