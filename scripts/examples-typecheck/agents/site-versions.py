import asyncio
import json
import os
import time
import urllib.request
from pathlib import Path

from tangle_sandbox import (
    AsyncSandbox,
    BackendConfig,
    CliAuthReference,
    ModelRoutingConfig,
    NotFoundError,
)

PROMPT = (
    "Use your be-ambitious skill. Build the landing page "
    "for Midnight Broth, a ramen stall that only opens after "
    "midnight. One file, site/index.html. Make no mistakes."
)

# Pin the same skill in all four sandboxes.
SKILL = (
    "https://raw.githubusercontent.com/drewstone/dotfiles/"
    "8d61ec909cb106eca823a4f678c7501cb2317fde/"
    "claude/skills/be-ambitious/SKILL.md"
)
with urllib.request.urlopen(SKILL) as response:
    skill = response.read().decode()
profile = {
    "name": "midnight-broth",
    "harness": "claude-code",
    "model": {"default": "claude-sonnet-5-5"},
    "resources": {
        "skills": [{"kind": "inline", "name": "be-ambitious", "content": skill}]
    },
}
# A Claude plan login, stored as a sandbox secret.
login = json.loads(os.environ["CLAUDE_LOGIN"])
out = Path(os.getenv("OUT", "out"))
out.mkdir(parents=True, exist_ok=True)
t0 = time.monotonic()


async def main() -> None:
    async with AsyncSandbox() as client:
        results = await asyncio.gather(*(
            version(client, n) for n in range(1, 5)
        ))
    (out / "summary.json").write_text(json.dumps(results, indent=2))


async def version(client: AsyncSandbox, n: int) -> dict[str, object]:
    name = f"v{n}"
    box = await client.create(
        max_spend_usd=0.02,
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
    start_ms = round((time.monotonic() - t0) * 1000)
    print(name, box.id, start_ms)
    try:
        async for event in box.stream_prompt(PROMPT):
            print(box.id, event.type)
        end_ms = round((time.monotonic() - t0) * 1000)
        try:
            html = await box.fs.read("site/index.html")
        except NotFoundError:
            html = await box.fs.read("/home/agent/site/index.html")
        (out / f"{name}.html").write_text(html)
        return {
            "id": name, "sandboxId": box.id,
            "startMs": start_ms, "endMs": end_ms,
        }
    finally:
        try:
            print(box.id, await box.get_spend_cap())
        finally:
            await box.delete()


asyncio.run(main())
