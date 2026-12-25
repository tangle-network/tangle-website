import os

from tangle_sandbox import EgressPolicy, ExecOptions, Sandbox, SandboxStatus

with Sandbox(api_key=os.environ["TANGLE_API_KEY"],
             base_url="https://sandbox.tangle.tools") as client:
    # Isolated: none of your account's secrets, startup scripts or Hub access.
    box = client.create_isolated(
        agent=False,
        runtime="firecracker",
        egress_policy=EgressPolicy(mode="blocked"),
        max_lifetime_seconds=300,
    )
    try:
        box.wait_for(SandboxStatus.RUNNING)
        box.write("/tmp/task.py", "print(6 * 7)\n")
        result = box.exec("python3 /tmp/task.py",
                          ExecOptions(timeout_ms=10_000))
        assert result.exit_code == 0
        assert result.stdout.strip() == "42"
        assert box.egress_denials() == []
        print(result.stdout)
    finally:
        box.delete()
