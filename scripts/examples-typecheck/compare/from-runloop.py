from tangle_sandbox import (
    ExecOptions, GitConfig, Sandbox, SandboxStatus,
)

client = Sandbox()  # reads TANGLE_API_KEY
wait = ExecOptions(timeout_ms=300_000)

box = client.create(
    agent=False,
    git=GitConfig(
        url="https://github.com/tangle-network/sandbox-demo"),
    max_lifetime_seconds=900,
    delete_after_stopped_seconds=300,
    max_spend_usd=0.1,
)
try:
    box.wait_for(SandboxStatus.RUNNING)
    install = box.exec("npm ci", wait)
    if install.exit_code != 0:
        raise RuntimeError(install.stdout)
    test = box.exec("npm test", wait)
    print(test.exit_code, test.stdout)
finally:
    box.delete()
    client.close()
