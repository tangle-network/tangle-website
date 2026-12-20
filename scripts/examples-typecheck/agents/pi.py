import json
import os
import sys
import time
import urllib.parse
import urllib.request

from tangle_sandbox import (
    BackendConfig,
    GitConfig,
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
    "metadata": {
        "skillSource": "github:drewstone/dotfiles/"
        "claude/skills/be-ambitious@8d61ec909cb106eca823a4f678c7501cb2317fde",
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
    started = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your be-ambitious skill. Center a div. Prove it "
            "to the pixel. Make no mistakes."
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
