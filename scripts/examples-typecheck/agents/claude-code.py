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
    session = tui.start(
        profile=profile,
        initial_prompt=(
            "Use your sharpen skill and run it: build me a "
            "company. You pick which one. Then use your reframe "
            "skill on it and run that too. Make no mistakes."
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
