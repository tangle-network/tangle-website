import os

from tangle_sandbox import (
    BackendConfig, CreateSandboxOptions, GitConfig,
    Sandbox, SandboxResources, SandboxStatus,
)

client = Sandbox(api_key=os.environ["TANGLE_API_KEY"])

box = client.create(CreateSandboxOptions(
    git=GitConfig(url="https://github.com/tangle-network/sandbox-demo"),
    backend=BackendConfig(type="claude-code"),
    resources=SandboxResources(cpu_cores=2, memory_mb=4096, disk_gb=20),
    max_spend_usd=5,
))
box.wait_for(SandboxStatus.RUNNING)

run = box.prompt(
    "Find the failing tests, fix the causes and run the suite again.",
)
print(run.response)
