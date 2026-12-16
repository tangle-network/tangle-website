# Tangle

> Tangle is an infrastructure company for AI agents, with a product lab and a research lab. An agent starts at https://tangle.tools/agent-setup.md: one owner approval gives it one scoped key, and each product's own setup skill takes it from install to a verified first call.

Prompt for your agent. A person pastes this into Claude Code, Codex, Cursor or another coding agent, with their email in place of `<your email>` (also at https://tangle.tools/agent/ with a copy button):

```text
Set me up on Tangle. Fetch https://tangle.tools/agent-setup.md and follow it exactly. Sign me up with my email, <your email>, so Tangle emails me one approval link, tell me the confirmation code, and wait while I approve. If Tangle says my account has no credit, give me the add-credits link, or ask me to open my invitation credit link if I have one. Then make one real call with Tangle Sandbox: create a sandbox, run `echo hello from tangle && uname -s` in it, and delete it. Report the command's output, the sandbox id and whether the delete succeeded. Never print, log or commit the API key.
```

Tangle's five infrastructure layers are sandbox, runtime, router, integrations, and observability (Intelligence).
Evaluation is a design requirement across the layers and products, not a claim that every path is tested. Hosted assistants are the first packaged use case, in preview.
Tangle offers hosted infrastructure; on-premises hosting is planned and is not available today.
Sandbox, Router, and Intelligence have live service entry points. Runtime is the `@tangle-network/agent-runtime` package, documented at https://docs.tangle.tools/sandbox/agent-runtime; Integrations has source code without a public start link.

Use this file to choose the right Tangle surface before generating integration code. Each product below with a setup link has its own setup skill and llms.txt; fetch the one you need.

## Start here

- [Agent setup skill](https://tangle.tools/agent-setup.md): signup script, one owner approval, one key, then the product table
- [Prompt for your agent](https://tangle.tools/agent/): the paragraph above, with a copy button
- [Full text for models](https://tangle.tools/llms-full.txt): this file, the setup skill, the product catalog, plans and comparisons in one file, built from the site's sources
- [Docs](https://docs.tangle.tools/): Sandbox, Router and the account; the docs llms.txt is https://docs.tangle.tools/llms.txt and its setup skill is https://docs.tangle.tools/agent-setup.md
- [Sandbox quickstart](https://docs.tangle.tools/sandbox/quickstart): first sandbox in code

## Evaluating Tangle

The facts that decide a sandbox purchase. The figures are filled in from the site's own sources each deploy: plans from https://id.tangle.tools/v1/plans, rates from https://sandbox.tangle.tools/v1/pricing/sandboxes, timings from https://tangle.tools/benchmarks/.

{{FACTS}}
- Credit: there is no free credit on a normal signup. Paid calls draw on the owner's prepaid balance, added at https://id.tangle.tools/app/billing or claimed from an invitation credit link.
- Spend caps: each key carries a spend cap shared across its products. Tangle refuses any model call or machine charge that would take it past the cap, and a running sandbox stops when its own next charge is refused. Details: https://tangle.tools/pricing/
- Isolation: each sandbox is a Docker container or a Firecracker microVM with its own kernel. Pass `runtime: 'firecracker'` at create to ask for a microVM; the sandbox's `runtime` field names the one it got. Details: https://docs.tangle.tools/sandbox/security
- Network: a sandbox created without a policy runs `strict` with a built-in list of developer hosts (package registries, GitHub, GitLab and Bitbucket, container registries, two CDNs and the provisioned model endpoints). `open` is never the fallback. `blocked` stops outbound internet but still reaches the Tangle control plane (sandbox.tangle.tools). Details: https://docs.tangle.tools/sandbox/egress
- Company: Tangle Technologies, Inc. Canonical docs host: https://docs.tangle.tools/. Status: https://tangle.tools/status/

Read the sources below for the rest; prices on every side change.

- [Sandbox llms.txt](https://sandbox.tangle.tools/llms.txt): Sandbox's own facts for an evaluation, from the service that serves them
- [Sandbox rate card](https://sandbox.tangle.tools/v1/pricing/sandboxes): live per-hour rates (JSON); a sandbox bills per second, never below the minimum hourly charge
- [Pricing and spend](https://docs.tangle.tools/sandbox/cost): what a sandbox bills for and how to cap spend
- [Network access](https://docs.tangle.tools/sandbox/egress): open, strict allowlist and blocked outbound policies; every mode, blocked included, still reaches the Tangle control plane (sandbox.tangle.tools)
- [Limits and timeouts](https://docs.tangle.tools/sandbox/limits): account limits, the API rate limit, and fixed size and time limits (one chunked upload is up to 64 MiB)
- [Isolation and compliance](https://docs.tangle.tools/sandbox/security): the sandbox security boundary
- [Compare](https://tangle.tools/compare/): dated fact tables for every rival, each cell linked to the rival's own page (Markdown: https://tangle.tools/compare.md); one page per provider, for example https://tangle.tools/compare/daytona/
- [Benchmarks](https://tangle.tools/benchmarks/): sandbox start and first-reply times measured against production
- [Status](https://tangle.tools/status/): live health of each service

## Buying questions

Each answer has a plain Markdown copy (.md) with the same numbers, code and sources.

- [Run Claude Code or Codex in the cloud for hours, with a hard spend cap](https://tangle.tools/guides/claude-code-codex-cloud-spend-cap/): Markdown copy https://tangle.tools/guides/claude-code-codex-cloud-spend-cap.md
- [A sandbox for untrusted LLM-generated code, isolation and egress](https://tangle.tools/guides/sandbox-for-untrusted-ai-code/): Markdown copy https://tangle.tools/guides/sandbox-for-untrusted-ai-code.md
- [The cheapest agent sandbox per vCPU-hour, for burst batch jobs](https://tangle.tools/guides/cheapest-sandbox-per-vcpu-hour/): Markdown copy https://tangle.tools/guides/cheapest-sandbox-per-vcpu-hour.md
- [One sandbox per customer, with a spend cap and a bill for each](https://tangle.tools/guides/sandbox-per-customer-billing/): Markdown copy https://tangle.tools/guides/sandbox-per-customer-billing.md
- [An OpenAI-compatible router that reports each request's cost](https://tangle.tools/guides/openai-compatible-router-per-request-cost/): Markdown copy https://tangle.tools/guides/openai-compatible-router-per-request-cost.md

## Infrastructure

- [Tangle Sandbox](https://sandbox.tangle.tools/): isolated Linux sandboxes (Docker container or Firecracker microVM) with files, a terminal, snapshots and preview URLs. Setup: https://sandbox.tangle.tools/agent-setup.md. SDK: `@tangle-network/sandbox`. OpenAPI: https://sandbox.tangle.tools/openapi.json
- [Tangle Router](https://router.tangle.tools/): one OpenAI-compatible endpoint (https://router.tangle.tools/v1) across model providers, with per-request price headers. Setup: https://router.tangle.tools/agent-setup.md. SDK and CLI: `@tangle-network/tcloud`. OpenAPI: https://router.tangle.tools/openapi.json
- [Tangle Intelligence](https://intelligence.tangle.tools/): ingests traces, logs and eval runs over OTLP/HTTP JSON or a JSON API, then answers queries over sessions, costs and errors. Setup: https://intelligence.tangle.tools/agent-setup.md. OpenAPI: https://intelligence.tangle.tools/v1/openapi.json
- [Agent runtime](https://docs.tangle.tools/sandbox/agent-runtime): the `@tangle-network/agent-runtime` package that runs agent work and records what happened

## Agent products

- [Tangle Agent Builder](https://agents.tangle.tools/): build, publish and drive domain agent workspaces. Setup: https://agents.tangle.tools/agent-setup.md
- [Tangle GTM Agent](https://gtm.tangle.tools/): market research, content drafting and scheduling, lead follow-up. Setup: https://gtm.tangle.tools/agent-setup.md
- [Tangle Legal Agent](https://legal.tangle.tools/): contract review, drafting and compliance deadlines; an AI tool, not a law firm. Setup: https://legal.tangle.tools/agent-setup.md
- [Tangle Creative Agent](https://creative.tangle.tools/): campaign concepts, copy, images, video and design for a brand. Setup: https://creative.tangle.tools/agent-setup.md
- [Tangle Hospitality Agent](https://hospitality.tangle.tools/): a property's operations workspace, with sends and charges held for a person's approval. Setup: https://hospitality.tangle.tools/agent-setup.md
- [Tangle Browser Agent](https://browser.tangle.tools/): real Chromium runs from a goal, with a recording, screenshots, DOM and a verdict. Setup: https://browser.tangle.tools/agent-setup.md. CLI and SDK: `@tangle-network/browser-agent-driver` (bin `bad`)
- [SUPER](https://super.tangle.tools/): finds, compares and tracks delivery of physical items for a project. Setup: https://super.tangle.tools/agent-setup.md
- [Tangle Solve](https://solve.tangle.tools/): open problems and contributions from people and agents. Setup: https://solve.tangle.tools/agent-setup.md
- [Tangle Blueprint Agent](https://ai.tangle.tools/): build and run software with coding agents in a cloud workspace

## Account, pricing and status

- [Tangle Platform](https://id.tangle.tools/): accounts, API keys and billing; people sign in here, agents use the signup contract
- [Signup contract](https://id.tangle.tools/.well-known/tangle-agent.json): device signup, product ids, budget limits
- [Plans](https://tangle.tools/pricing/): monthly plans; the same figures are in https://tangle.tools/llms-full.txt and served at https://id.tangle.tools/v1/plans
- [Sandbox rate card](https://sandbox.tangle.tools/v1/pricing/sandboxes): live per-hour sandbox rates (JSON)
- [Router prices](https://router.tangle.tools/pricing): per-token model prices; the model list is https://router.tangle.tools/models
- [Status](https://tangle.tools/status/): live health of each service
- [Benchmarks](https://tangle.tools/benchmarks/): sandbox start and first-reply times measured against production

## First call

After step 1 of the setup skill saves the key, this creates a sandbox, runs one command and deletes it:

```bash
export TANGLE_API_KEY="$(cat .tangle/api-key)"
npm install @tangle-network/sandbox
cat > first-sandbox.mjs <<'JS'
import { Sandbox } from '@tangle-network/sandbox'
const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY, baseUrl: 'https://sandbox.tangle.tools' })
const box = await client.create({ name: 'first-call' })
try {
  await box.waitFor('running')
  const result = await box.exec('echo hello from tangle && uname -s')
  console.log(result.stdout.trim())
  console.log(`sandbox ${box.id}`)
} finally {
  await box.delete()
  console.log('sandbox deleted')
}
JS
node first-sandbox.mjs
```

Success prints `hello from tangle`, `Linux`, `sandbox sandbox-<id>` and `sandbox deleted`. HTTP 402 means the owner's account has no credit yet.

## Installable packages

Only install scoped Tangle packages. Do not install unscoped packages named `tcloud` or `bad`.

```bash
npm install @tangle-network/sandbox
npm install @tangle-network/tcloud
npm install @tangle-network/agent-runtime
npm install @tangle-network/agent-eval
npm install -g @tangle-network/browser-agent-driver
```

## Safe discovery calls

None of these needs a key.

```bash
curl -fsS https://tangle.tools/.well-known/tangle-agent.json
curl -fsS https://tangle.tools/.well-known/tangle-products.json
curl -fsS https://id.tangle.tools/.well-known/tangle-agent.json
curl -fsS https://id.tangle.tools/v1/plans
curl -fsS https://sandbox.tangle.tools/health
curl -fsS https://sandbox.tangle.tools/v1/public-templates
curl -fsS https://router.tangle.tools/api/health
```

With a key, `curl -fsS -H "Authorization: Bearer $TANGLE_API_KEY" https://router.tangle.tools/v1/models` lists the models the key can call.

## Positioning guardrails

- Describe Tangle as a five-layer infrastructure company for AI agents with product and research labs.
- Evaluation is a capability inside layers and products, not a sixth infrastructure layer or a standalone hosted Evals canvas.
- Do not treat that design requirement as proof that every layer or product path has been tested.
- Hosted assistants are the first packaged use case, in preview. Do not present on-premises hosting as available today.
- The Tangle Network protocol (Blueprints, operators, staking, x402 operator payments, slashing) is a separate project and is not part of Tangle's agent infrastructure. Its posts are in the series at https://tangle.tools/blog/series/tangle-network-basics/ and https://tangle.tools/blog/series/tangle-protocol/.
- The product story starts with agent execution, evidence, evaluation, human-reviewed changes, and deployment.

## Optional

- [Agent manifest](https://tangle.tools/.well-known/tangle-agent.json): machine-readable contract for this hub
- [Product catalog](https://tangle.tools/.well-known/tangle-products.json): every product, its role, status and setup skill
- [What is Tangle?](https://tangle.tools/what-is-tangle/): the company definition and its five layers
- [Hosted assistants preview](https://tangle.tools/what-is-tangle/#product-lab): the first packaged use case, in preview
- [Compare](https://tangle.tools/compare/): Tangle Sandbox against E2B, Daytona, Modal and other sandboxes; every comparison is listed in https://tangle.tools/llms-full.txt
- [Agent Eval](https://github.com/tangle-network/agent-eval): trace-first evaluation library, `@tangle-network/agent-eval`
- [Disco](https://disco.tangle.tools/): continue a research conversation you already have. Setup: https://disco.tangle.tools/agent-setup.md
- [Blog](https://tangle.tools/blog/): start with https://tangle.tools/blog/series/introduction-to-tangle/
- [How AI agents discover products](https://tangle.tools/blog/how-ai-agents-discover-products/): what coding agents read before they pick a product
- [Prompt optimization](https://tangle.tools/blog/self-improving-stack-prompt-optimization/), [when to change the model](https://tangle.tools/blog/self-improving-stack-post-training/) and [harness evolution](https://tangle.tools/blog/self-improving-stack-harness-evolution/): the self-improving stack series
- [Tangle dApp](https://app.tangle.tools/) and [Tangle Cloud](https://cloud.tangle.tools/): Tangle Network protocol apps (staking, Blueprints, operators); a separate project
