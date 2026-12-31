import os

from tangle_sandbox import Sandbox, SandboxStatus

with Sandbox(api_key=os.environ["TANGLE_API_KEY"],
             base_url="https://sandbox.tangle.tools") as client:
    box = client.create(idle_timeout_seconds=600)
    try:
        box.wait_for(SandboxStatus.RUNNING)
        box.write("/tmp/hello.py", "print('hello from Tangle')\n")
        run = box.exec("python3 /tmp/hello.py")
        if run.exit_code != 0 or run.stdout.strip() != "hello from Tangle":
            raise RuntimeError("Check the command output.")
        print(run.exit_code, run.stdout.strip())
    finally:
        box.delete()
