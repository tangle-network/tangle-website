import json
import os
import sys
import time
import urllib.request

from tangle_sandbox import (
    BackendConfig,
    CliAuthReference,
    ModelRoutingConfig,
    Sandbox,
    TerminalOutput,
)

# Drew's skills, pinned to one commit of his dotfiles.
SKILLS = (
    "https://raw.githubusercontent.com/drewstone/"
    "dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/claude/skills/"
)


def read(path: str) -> str:
    with urllib.request.urlopen(SKILLS + path) as response:
        return response.read().decode()


profile = {
    "name": "sharpen-claude",
    "harness": "claude-code",
    "model": {"default": "claude-opus-5-5"},
    "resources": {
        "skills": [
            {"kind": "inline", "name": name, "content": read(f"{name}/SKILL.md")}
            for name in ["sharpen", "reframe", "be-ambitious"]
        ]
    },
}
# A Claude plan login, stored as a sandbox secret.
login = json.loads(os.environ["CLAUDE_LOGIN"])
box = Sandbox().create(
    max_spend_usd=0.1,
    max_lifetime_seconds=900,
    secrets=[login["secretEnv"]],
    backend=BackendConfig(
        type="claude-code",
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
    tui = box.session().interactive()
    tui.start(
        profile=profile,
        initial_prompt=(
            "Use your sharpen skill and run it: build me a "
            "company. You pick which one. Then use your reframe "
            "skill on it and run that too. Make no mistakes."
        ),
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
