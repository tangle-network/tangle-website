import { HubClient } from "@tangle-network/hub-sdk";

const hub = new HubClient({ baseUrl: "https://id.tangle.tools", apiKey: process.env.TANGLE_API_KEY! });

// A workflow whose trigger is its own webhook. Each POST starts Claude Code in a fresh sandbox
// on a copy of the repo, then posts what it found to a GitHub issue through your Hub connection.
const workflow = await hub.workflows.create(`
name: fix-on-ci-failure
on: { webhook: {} }
do:
  - id: fix
    agent.run:
      profile:
        harness: claude-code
        model: { default: anthropic/claude-sonnet-5-5, metadata: { credentialSource: subscription } }
        prompt: { instructions: ["You fix failing builds. Reply with the cause and the diff, under 25 lines."] }
      source: { repo: tangle-network/sandbox-demo }
      topology: { single: {} }
      prompt: "CI failed on \${trigger.ref}: \${trigger.failure}. Find the cause, fix it and rerun npm test."
  - integration.invoke:
      path: github.issues.createComment
      input: { owner: tangle-network, repo: sandbox-demo, issue_number: 3, body: "\${steps.fix.text}" }
`);
try {
  // Your CI, GitHub or Stripe sends this request when something happens.
  const delivery = await fetch(new URL(workflow.hook!.url, "https://id.tangle.tools"), {
    method: "POST",
    headers: { authorization: `Bearer ${workflow.hook!.token}`, "content-type": "application/json" },
    body: JSON.stringify({ ref: "main", failure: "npm test: 3 of 9 tests fail" }),
  });
  const { data: { runId } } = await delivery.json(); // 202: the run is queued

  for await (const event of hub.workflows.watchRun(workflow.id, runId)) {
    if (event.type === "action.started") console.log("started", event.kind);
    if (event.type === "action.finished") console.log("finished", event.kind, event.status);
  }
  const run = await hub.workflows.getRun(workflow.id, runId);
  const [fix, comment] = run.actionResults;
  console.log((fix.output as { text: string }).text);
  console.log((comment.output as { html_url: string }).html_url);
} finally {
  await hub.workflows.delete(workflow.id);
}
