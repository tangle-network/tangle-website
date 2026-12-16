import { HubClient, HubSdkError } from "@tangle-network/hub-sdk";
import { Sandbox } from "@tangle-network/sandbox";

const hub = new HubClient({ baseUrl: "https://id.tangle.tools", apiKey: process.env.TANGLE_API_KEY! });
const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY!, baseUrl: "https://sandbox.tangle.tools" });

// Read through the GitHub account connected once on the Hub. Your code never holds a GitHub token.
const issue = { owner: "tangle-network", repo: "sandbox-demo", issue_number: 3 };
const { result } = await hub.tools.invoke("github.issues.listComments", issue);
const thread = result as { body: string }[];

const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: {
    type: "claude-code",
    model: { cliAuth: { account: "me", secretEnv: "CLAUDE_TOKEN", format: "token" } },
  },
  secrets: ["CLAUDE_TOKEN"],
});
try {
  const draft = await box.prompt(
    `This comment proposes a fix for a failing build. Check it against the code and draft a reply for the maintainers:
does it fix the cause, and what should they do next? Under 80 words.\n\n${thread.at(-1)?.body}`,
  );
  if (!draft.success) throw new Error(draft.error);

  // Reads go straight through. A write waits until the account owner approves it with a passkey.
  await hub.tools.invoke("github.issues.createComment", { ...issue, body: draft.response });
} catch (error) {
  if (!(error instanceof HubSdkError) || error.code !== "HUB_APPROVAL_REQUIRED") throw error;
  const { approval } = error.details as { approval: { id: string; status: string; proofFloor: string } };
  console.log(`${approval.status}: the owner approves with a ${approval.proofFloor}`);
  // Send the owner to approval.url. Once approved, call invoke again with { approvalId: approval.id }.
  await hub.approvals.cancel(approval.id); // this demo withdraws the request instead
} finally {
  await box.delete();
}
