import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: { type: "claude-code" },
});

await box.prompt("`npm test` fails. Find the cause and fix it.");

// Run the tests yourself, then keep the change.
const tests = await box.exec("npm test");
const patch = await box.exec("git diff");
console.log(tests.exitCode === 0 ? patch.stdout : tests.stdout);

await box.delete();
