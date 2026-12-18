import { Sandbox } from "@tangle-network/sandbox";

const apiKey = process.env.TANGLE_API_KEY;
if (!apiKey) throw new Error("Set TANGLE_API_KEY first.");
const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });
const box = await client.create({ idleTimeoutSeconds: 600 });
try {
  await box.write("/tmp/hello.py", "print('hello from Tangle')\n");
  const run = await box.exec("python3 /tmp/hello.py");
  if (run.exitCode !== 0 || run.stdout.trim() !== "hello from Tangle") {
    throw new Error("Check the command output.");
  }
  console.log(run.exitCode, run.stdout.trim());
} finally {
  await box.delete();
}
