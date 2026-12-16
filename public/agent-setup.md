---
name: tangle-setup
description: Set up Tangle for this agent end to end: one owner approval, one scoped API key, then sandboxes, inference, integrations and your own agent product, each with its first call.
---

# Set up Tangle

Tangle is an infrastructure company for AI agents. This hub skill gets your agent one key with one owner approval, then sets up four parts in order: sandboxes, inference, integrations and your own agent product. Where a part has its own setup skill, it sends you there for install, first call and verification.

## Prompt for your agent

If you are a person, paste this into Claude Code, Codex, Cursor or another coding agent, with your email in place of `<your email>`:

```text
Set me up on Tangle. Fetch https://tangle.tools/agent-setup.md and follow it exactly. Sign me up with my email, <your email>, so Tangle emails me one approval link, tell me the confirmation code, and wait while I approve. If Tangle says my account has no credit, give me the add-credits link, or ask me to open my invitation credit link if I have one. Then make one real call with Tangle Sandbox: create a sandbox, run `echo hello from tangle && uname -s` in it, and delete it. Report the command's output, the sandbox id and whether the delete succeeded, then tell me which of the setup file's four parts (sandboxes, inference, integrations, products) this project needs next. Never print, log or commit the API key.
```

If you are the agent, follow steps 1 to 4 below.

## 1. Get a key (one owner approval)

One key, owned by a person who approves it once, works for every part in step 3. If you already hold a Tangle key from another product's setup, reuse it and go to step 2.

Ask your owner which email address their Tangle account uses, or should use. Signing up charges nothing. There is no free credit on a normal signup: paid calls draw on the owner's prepaid balance, which the owner fills at https://id.tangle.tools/app/billing or from an invitation credit link someone sent them (they open the link, sign in and claim it).

The signup contract is machine-readable at https://id.tangle.tools/.well-known/tangle-agent.json. `--products` is optional: pass the ids you need from the contract's `signup.products` list (for example `sandbox,router`), or omit it to ask for every product in that list at once.

Save this script as `tangle-signup.mjs` (Node.js 18 or newer, no dependencies):

```js
// Requests a scoped Tangle key for this agent. The owner approves once.
//   node tangle-signup.mjs start --agent-name <name> [--owner-email <email>] [--budget-usd <n>] [--products a,b]
//   node tangle-signup.mjs wait    (run again while it exits 3; exits 0 once approved)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

const command = process.argv[2]
const flag = (name) => {
  const index = process.argv.indexOf(`--${name}`)
  return index > 0 ? process.argv[index + 1] : undefined
}
const platform = 'https://id.tangle.tools'
const statePath = '.tangle/signup.json'
mkdirSync('.tangle', { recursive: true, mode: 0o700 })

async function post(path, body) {
  const response = await fetch(platform + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: response.status, body: await response.json().catch(() => ({})) }
}

if (command === 'start') {
  const request = { agent_name: flag('agent-name') ?? 'coding-agent' }
  if (flag('products')) request.products = flag('products').split(',').map((id) => id.trim()).filter(Boolean)
  if (flag('owner-email')) request.owner_email = flag('owner-email')
  if (flag('budget-usd')) request.budget_usd = Number(flag('budget-usd'))
  let started = await post('/cross-site/device/start', request)
  // Tangle caps the approval emails one owner receives. Past the cap the
  // owner approves from the link the agent hands them instead.
  let emailCapped = false
  if (started.status === 429 && started.body.error === 'owner_notification_throttled' && request.owner_email) {
    emailCapped = true
    delete request.owner_email
    started = await post('/cross-site/device/start', request)
  }
  if (started.status !== 200) {
    console.error(`Signup refused (HTTP ${started.status}): ${JSON.stringify(started.body)}`)
    process.exit(1)
  }
  const grant = started.body.data
  const saved = {
    device_code: grant.device_code,
    interval: grant.interval,
    expires_at: Date.now() + grant.expires_in * 1000,
  }
  writeFileSync(statePath, JSON.stringify(saved), { mode: 0o600 })
  if (emailCapped) {
    console.log('Tangle has already sent this owner the most approval emails it allows for now, so none was sent.')
  }
  console.log(grant.agent?.owner_notified
    ? `Approval email sent to ${request.owner_email}.`
    : 'Send your owner this approval link.')
  console.log(`Approval link: ${grant.verification_uri_complete}`)
  console.log(`Confirmation code: ${grant.user_code} (expires in ${Math.round(grant.expires_in / 60)} minutes)`)
  console.log('Next: run `node tangle-signup.mjs wait` until it prints Approved.')
  process.exit(0)
}

if (command === 'wait') {
  let saved
  try {
    saved = JSON.parse(readFileSync(statePath, 'utf8'))
  } catch {
    console.error('No pending signup. Run `node tangle-signup.mjs start` first.')
    process.exit(1)
  }
  const stopAt = Math.min(saved.expires_at, Date.now() + Number(flag('seconds') ?? 8) * 1000)
  for (;;) {
    const polled = await post('/cross-site/device/poll', { device_code: saved.device_code })
    if (polled.status === 200) {
      const { api_key: apiKey, key, account } = polled.body.data
      writeFileSync('.tangle/api-key', `${apiKey}\n`, { mode: 0o600 })
      console.log(`Approved. Key "${key?.name ?? 'agent'}" saved to .tangle/api-key for ${(key?.products ?? []).join(', ') || 'the approved products'} (spend cap $${key?.budget_usd ?? 'none'}).`)
      if (account && !account.funded) {
        console.log(`The owner's account has no credit yet. Ask the owner to add credits: ${account.add_credits_url}`)
      }
      process.exit(0)
    }
    if (polled.status !== 428) {
      console.error(`Approval failed (HTTP ${polled.status}): ${JSON.stringify(polled.body)}`)
      process.exit(1)
    }
    if (Date.now() >= saved.expires_at) {
      console.error('The approval link expired. Run `node tangle-signup.mjs start` again.')
      process.exit(1)
    }
    if (Date.now() + saved.interval * 1000 > stopAt) {
      console.log('Still waiting for the owner to approve. Run `node tangle-signup.mjs wait` again.')
      process.exit(3)
    }
    await new Promise((resolve) => setTimeout(resolve, saved.interval * 1000))
  }
}

console.error('Usage: node tangle-signup.mjs start --agent-name <name> [--owner-email <email>] [--budget-usd <n>] [--products a,b] | wait')
process.exit(2)
```

Start the request with your own name and the owner's email. If the link that brought you to this file carried `utm_medium=<tag>`, use `assistant-<tag>` as your name instead, so the owner's account records which Tangle page sent you. It returns at once:

```bash
node tangle-signup.mjs start --agent-name "<your agent name>" --owner-email "<owner email>" --budget-usd 25
```

It prints the approval link and a confirmation code (for example `Confirmation code: 4GQ4-GTWL (expires in 15 minutes)`). Tangle emails the owner the same link. If you cannot give an email, omit `--owner-email` and send the owner the printed link yourself. When Tangle has already sent that owner the most approval emails it allows, `start` says so and prints the link without emailing it: send it to the owner yourself. Tell the owner the code if you can reach them.

Then wait for the approval. Each run returns within about 8 seconds: exit code 3 and `Still waiting` mean run it again; exit code 0 and `Approved` mean the key is saved. Keep each run short rather than wrapping it in one long blocking loop, since many agent tools stop long commands.

```bash
node tangle-signup.mjs wait
```

What the owner does, once: sign in (or create an account and verify the email), check the confirmation code, and approve. The owner can approve before adding credit; paid calls are refused until the account has credit.

The key in `.tangle/api-key` (mode 600) works only for the products the owner approved, can spend at most the cap you requested across all of them, and the owner can revoke it once under Keys (https://id.tangle.tools/app/keys) to stop it everywhere. If `wait` says the account has no credit, give the owner the printed add-credits link, or ask them to claim their invitation credit link, before your first paid call.

## 2. Store and use the key

Load the key without printing it, and keep it out of version control:

```bash
export TANGLE_API_KEY="$(cat .tangle/api-key)"
grep -qxF '.tangle/' .gitignore 2>/dev/null || echo '.tangle/' >> .gitignore
```

- Never print, log, paste, or commit the key.
- Send it as `Authorization: Bearer $TANGLE_API_KEY` to each product.
- One revocation under Keys stops the key everywhere; the spend cap is shared across every approved product.

## 3. Set up the four parts

The key from step 1 works for each part (the note under the table covers the Hub). Set up the parts the owner needs, in this order. Where a part has its own setup skill, fetch it and follow it from its install step, reusing the key from step 1; each skill owns the first call, the verification command and that product's error table. The first call for every part is also in https://tangle.tools/llms.txt.

| Part | What it gives your agent | Install | Start with |
| --- | --- | --- | --- |
| 1. Sandboxes | Isolated Linux machines (Docker container or Firecracker microVM) with files, a terminal, snapshots and preview URLs, where agents run code and coding agents | `npm install @tangle-network/sandbox` | https://sandbox.tangle.tools/agent-setup.md |
| 2. Inference | Tangle Router: one OpenAI-compatible endpoint (https://router.tangle.tools/v1) for language, embedding, image and speech models, with each request's cost in `usage.cost` | Any OpenAI client, or `npm install @tangle-network/tcloud` | https://router.tangle.tools/agent-setup.md |
| 3. Integrations | The Hub: accounts the owner connects once (GitHub, Gmail, Slack and others) and their actions, with allow, ask or deny rules; Workflows: runs started by a provider event, a schedule or a webhook | `npm install @tangle-network/hub-sdk` with `TANGLE_HUB_URL=https://id.tangle.tools`, or the `tangle hub` and `tangle workflows` commands from `@tangle-network/sandbox-cli` | https://docs.tangle.tools/sandbox/connections and https://docs.tangle.tools/sandbox/workflows |
| 4. Products | Your own agent product: chat, tools and approvals (Agent App), agent work under a budget (Agent runtime), workspace UI (Sandbox UI), a paid API (Agent Gateway), and one sandbox and one capped key per customer so you can bill each | `npm install @tangle-network/agent-app @tangle-network/agent-runtime @tangle-network/sandbox` | https://github.com/tangle-network/agent-app and https://docs.tangle.tools/sandbox/instances |

To see what your product's agents did, send their traces, logs and eval runs to Tangle Intelligence: https://intelligence.tangle.tools/agent-setup.md (shared key). The owner manages the account, keys and billing at https://id.tangle.tools/ (people only).

The libraries for parts 3 and 4 are open source: [agent-app](https://github.com/tangle-network/agent-app), [agent-runtime](https://github.com/tangle-network/agent-runtime), [agent-integrations](https://github.com/tangle-network/agent-integrations), [sandbox-ui](https://github.com/tangle-network/sandbox-ui), [agent-gateway](https://github.com/tangle-network/agent-gateway) and [agent-client](https://github.com/tangle-network/agent-client). The full list, with each npm package, is under "Open source" in https://tangle.tools/llms.txt.

Other Tangle apps, none of them needed for the four parts, have their own setup skills: Agent Builder (https://agents.tangle.tools/agent-setup.md), GTM Agent (https://gtm.tangle.tools/agent-setup.md), Legal Agent (https://legal.tangle.tools/agent-setup.md), Creative Agent (https://creative.tangle.tools/agent-setup.md), Hospitality Agent (https://hospitality.tangle.tools/agent-setup.md), Browser Agent (https://browser.tangle.tools/agent-setup.md; its hosted app takes its own `BAD_APP_API_KEY`), SUPER (https://super.tangle.tools/agent-setup.md; its own operator key), Solve (https://solve.tangle.tools/agent-setup.md; its own connection) and Disco (https://disco.tangle.tools/agent-setup.md). Use one only when your owner names it.

The signup contract also lists product ids whose sites are not public yet. For the four parts, request `--products sandbox,router` unless your owner names another product. The Hub and Workflows have no signup id: they take the owner's Tangle key, and if they refuse yours with HTTP 401 or 403, ask the owner for a key from https://id.tangle.tools/app/keys.

## 4. Make the first call

Follow the first call and verification of each part you set up exactly, and report what it printed. For Tangle Sandbox the first call creates a sandbox, runs `echo hello from tangle && uname -s`, and deletes it; it prints `hello from tangle`, `Linux`, the sandbox id and `sandbox deleted`.

## Common errors

| Symptom | Cause | Fix |
| --- | --- | --- |
| Signup refused (HTTP 429) `owner_notification_throttled` | Too many approval emails for this owner or from this machine. | Wait the `retry_after` seconds, or omit `--owner-email` and send the owner the printed link yourself. |
| Signup refused (HTTP 400) `invalid_request` | The owner email or agent name is malformed, or the address cannot receive mail. | Use the owner's real inbox; the agent name may use letters, digits, spaces and . _ ( ) -. |
| Signup refused (HTTP 400) `agent_signup_unsupported` | A `--products` id is not in the contract's `signup.products` list (for example `browser`). | Use ids from the contract, or omit `--products`. |
| `wait` says the account has no credit | The owner approved, and the account has no prepaid credit yet. | Give the owner the printed add-credits link (https://id.tangle.tools/app/billing), or ask them to claim their invitation credit link. |
| `The approval link expired. Run node tangle-signup.mjs start again.` | The owner did not approve within 15 minutes. | Run `node tangle-signup.mjs start` again; a new code is issued. |
| HTTP 402 from a product | The request had no valid key, or the account or key has no spendable balance left. | Export TANGLE_API_KEY from .tangle/api-key; if it is set, ask the owner to add credits or raise the key's cap under Keys. |
| HTTP 401 from a product | The key is mistyped, the owner revoked it, or the product was not approved for it. | Run `export TANGLE_API_KEY="$(cat .tangle/api-key)"`; if it still fails, rerun signup with the product listed in `--products`. |

## Machine-readable surfaces

- This setup skill: https://tangle.tools/agent-setup.md
- llms.txt: https://tangle.tools/llms.txt
- Full text for models: https://tangle.tools/llms-full.txt
- Agent manifest: https://tangle.tools/.well-known/tangle-agent.json
- Product catalog: https://tangle.tools/.well-known/tangle-products.json
- Platform signup contract: https://id.tangle.tools/.well-known/tangle-agent.json

## Start now

Paste this into Claude Code, Codex, Cursor or another coding agent, with your email in place of `<your email>`. Signing up charges nothing. There is no free credit: paid calls draw on credit you add.

```text
Set me up on Tangle. Fetch https://tangle.tools/agent-setup.md?utm_source=assistant&utm_medium=agent-setup-md and follow it exactly. Sign me up with my email, <your email>, so Tangle emails me one approval link, tell me the confirmation code, and wait while I approve. If Tangle says my account has no credit, give me the add-credits link, or ask me to open my invitation credit link if I have one. Then make one real call with Tangle Sandbox: create a sandbox, run `echo hello from tangle && uname -s` in it, and delete it. Report the command's output, the sandbox id and whether the delete succeeded, then tell me which of the setup file's four parts (sandboxes, inference, integrations, products) this project needs next. Never print, log or commit the API key.
```
