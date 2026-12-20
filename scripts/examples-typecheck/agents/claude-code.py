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
    started = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your sharpen skill and run it: build me a "
            "company. You pick which one. Then use your reframe "
            "skill on it and run that too. Make no mistakes."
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
