import asyncio
import json
import os
import urllib.request

from tangle_sandbox import (
    AsyncSandbox,
    BackendConfig,
    CliAuthReference,
    ModelRoutingConfig,
)

PROMPT = (
    "Use your be-ambitious skill. Build the landing page "
    "for Midnight Broth, a ramen stall that only opens after "
    "midnight. One file, site/index.html. Make no mistakes."
)

# Our founder's be-ambitious skill (drewstone/dotfiles), pinned.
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


async def version(client: AsyncSandbox) -> str:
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
    try:
        async for event in box.stream_prompt(PROMPT):
            print(box.id, event.type)
        return await box.fs.read("site/index.html")
    finally:
        print(box.id, await box.get_spend_cap())
        await box.delete()


async def main() -> None:
    # Four sandboxes at once, the same prompt in each.
    async with AsyncSandbox() as client:
        pages = await asyncio.gather(*(version(client) for _ in range(4)))
    print(f"{len(pages)} versions of the site")


asyncio.run(main())
