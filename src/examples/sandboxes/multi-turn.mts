import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: {
    type: "claude-code",
    model: { cliAuth: { account: "me", secretEnv: "CLAUDE_TOKEN", format: "token" } },
  },
  secrets: ["CLAUDE_TOKEN"], // your Claude plan pays for the model
});
try {
  // One session: each turn sees the files and the conversation the last one left.
  const session = { sessionId: "release" };
  const turns = [
    "`npm test` fails. Fix the cause in the source, not the tests.",
    "Add a test for each bug you fixed, next to the existing ones.",
    "Write CHANGELOG.md with one line per fix, naming the test that covers it.",
  ];
  for (const turn of turns) {
    const run = await box.prompt(turn, session);
    if (!run.success) throw new Error(run.error);
    console.log(run.response);
  }

  // Check the result yourself.
  const tests = await box.exec("npm test --silent > /tmp/tap; s=$?; grep -E '^# (tests|pass)' /tmp/tap; exit $s");
  if (tests.exitCode !== 0) throw new Error("The tests still fail.");
  console.log(tests.stdout, (await box.exec("cat CHANGELOG.md")).stdout);
} finally {
  await box.delete();
}
