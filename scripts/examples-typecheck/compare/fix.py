import os
import re
from tangle_sandbox import (
    BackendConfig, CreateSandboxOptions, GitConfig, Sandbox, SandboxStatus,
)

with Sandbox(api_key=os.environ["TANGLE_API_KEY"],
             base_url="https://sandbox.tangle.tools") as client:
    box = client.create(CreateSandboxOptions(
        git=GitConfig(url="https://github.com/tangle-network/sandbox-demo"),
        backend=BackendConfig(type="claude-code"),
    ))
    try:
        box.wait_for(SandboxStatus.RUNNING)
        base = box.exec("git rev-parse HEAD").stdout.strip()
        if not re.fullmatch("[a-f0-9]{40}", base):
            raise RuntimeError("Check the clone.")

        run = box.prompt(
            "Fix the failing npm tests. Edit only existing files in packages/."
        )
        print(run.response, run.usage)
        if not run.success:
            raise RuntimeError(run.error)

        # Test just the patch against the original tests.
        check = box.exec(f"""
            set -e
            dir=$(mktemp -d)
            git diff --binary {base} -- packages > "$dir/fix.patch"
            git worktree add -q --detach "$dir/check" {base}
            cd "$dir/check"
            git apply --whitespace=nowarn ../fix.patch
            npm test >../tests.log 2>&1 || {{ cat ../tests.log; exit 1; }}
            cat ../fix.patch
        """)
        if check.exit_code != 0 or not check.stdout.startswith("diff --git "):
            raise RuntimeError(check.stderr or check.stdout or "No working patch.")
        path = f"fix-{box.id}.patch"
        with open(path, "xb") as patch:
            patch.write(check.stdout.encode())
        print("Saved", path)
    finally:
        box.delete()
