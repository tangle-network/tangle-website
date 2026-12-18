# Customer sandbox preflight

[Reproduce Tangle’s measurements with Python or try the capped repair](../METHOD.md). This separate, optional tool checks one account you control. It exercises creation, a first command, writing a new marker, recovery, reading the marker and teardown. It has no scheduler. The public page uses no times from this tool.

## Offline first

From this directory, use Python 3.12. Run `python3 rivals.py --help` for the available clients. Running `python3 rivals.py PROVIDER` with a provider identifier from the table lists missing prerequisites without opening a connection.

Use an isolated environment to check the pinned clients. The tests replace provider calls with doubles. The optional upstream integration test needs the separate source checkout. No secret is needed for the tests.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest -v test_rivals
```

| Provider identifier | Client environment variables | Required setup fields in addition to cell |
|---|---|---|
| `e2b` | `E2B_API_KEY` | `image` holds a prepared template ID |
| `daytona` | `DAYTONA_API_KEY` | `region` and `image` for a registered Linux image |
| `modal` | `MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET` | `region`, existing `app` and `runtime` set to `vm` or `gvisor` |
| `blaxel` | `BL_WORKSPACE`, `BL_API_KEY` | `region` and `image` with the sandbox agent |

See [requirements.txt](requirements.txt) for pinned SDK versions.

## A permitted customer run

Check the terms for your particular use, including any restrictions on measurement, disclosure and publication. This sample requires a dedicated free account with no card and a provider-enforced stop. Allow more than 20 minutes before the earlier expiry. Keep tokens in the client environment. No credentials go in the plan. Use a clean client with just the named provider's project selected. Place no private files, secrets, volumes or model credentials in the guest.

Save a private JSON plan. The following deliberately fails closed. Replace the values only with confirmed facts for **your own** eligible project. Use an ISO timestamp with offset for the earlier of approval expiry and credit expiry. The worst-case USD amount must include storage and teardown even if a request is lost. Leave 20% of available credit untouched. The program checks declarations. It cannot verify the balance or terms itself.

```json
{
  "provider": "", "cell": "unmatched", "region": "", "app": "", "runtime": "", "image": "",
  "terms_allow_run": false, "dedicated_project": false, "no_card": false,
  "hard_stop": false, "quota_checked": false, "credit_usd": "0",
  "worst_case_usd": "0", "valid_until": ""
}
```

Set `provider` and fill the corresponding fields in the table. Replace `PROVIDER` in each command with that identifier. Use `python3 rivals.py PROVIDER --plan plan.json` to inspect the plan offline. Adding `--live` makes real provider calls and may consume credits. A successful check means one file survived this recovery path and the client observed teardown. It cannot prove RAM preservation, metering, matching metro or a passing coding task. Capture billing records separately. Check provider inventory after every exception, especially a lost create response. Use the emitted tag for reconciliation. Avoid repeating failed work. SDK transport retries are possible. Treat any unknown cleanup as open until the provider confirms it. Snapshot and storage lifecycle can outlast termination.

The module implements the five methods used by the [agent-container harness](https://github.com/tangle-network/agent-container/tree/55bbebac1570160a5588341a3e10a39715d99112/tests/harness/scripts/head-to-head). For maintainers with that checkout, apply h2h.patch at the indicated revision and put rivals.py and requirements.txt next to h2h_arms.py. The plan's customer field holds the nested object above. Run `python3 -I h2h_arms.py PROVIDER plan.json customer-check` for the offline path. The opt-in customer-preflight mode uses the same checks and the existing emitter. These modes leave the existing scheduled provider loops unchanged. The upstream source is optional for the standalone commands.

## Pair your own samples

An optional single-round mode lets a customer’s existing runner pair lifecycle trials. Include the same ISO week in each plan's `week` field before preflight. Save its successful one-line JSON response. Add `--round 0 --receipt preflight.json` to the standalone command to select the first sample. Without `--live` this still makes no requests. The round index must lie in 0–119. The preflight must match the provider, SDK, week, cell, image, region, app and runtime. This check only verifies local consistency. Recheck the balance, worst-case bound and permissions each time.

For each confirmed cell, plan 12 blocks of ten over three days at 00, 06, 12 and 18 UTC. Start the same index from the same client for each enrolled provider within one second. Retain refusals and failures. Wait for cleanup before advancing. Preserve all JSON lines, clock skew, machine grants and underlying provider receipts. The tool only runs one sample per invocation. The caller owns concurrency, deduplication, deadlines and settlement. Use `started_at` for launch skew. SDK waits may exceed the requested deadlines, so a timeout can be detected after the deadline. The first clock includes the provider create call. The second ends when `true` exits. Recovery through a verified marker read stays separate. Never treat an API region, snapshot boot, automatic wake or nominal CPU request as evidence of comparable placement, native resume or processing power. No ranking is generated.

## Keep failed tasks in the bill

A matched weekly run needs 120 paired attempts per operation, provider and confirmed cell. Keep preflights, startup and restore rows separate from the coding task. Bring the independently verified result and reconciled charges for each started task to `python3 ledger.py < tasks.jsonl`. One line per attempt in a single week, cell and task, rounds 0–119. A failed or timed-out attempt has verified set to false. For example

```json
{"week":"example","provider":"A","cell":"example","task":"patch","round":0,"op":"task","scored":true,"verified":false,"gross_usd":"0.02","net_usd":"0.00"}
{"week":"example","provider":"A","cell":"example","task":"patch","round":1,"op":"task","scored":true,"verified":true,"gross_usd":"0.03","net_usd":"0.00"}
```

The example costs $0.05 gross per pass, with 118 missing starts. Supply each attempt's full share of preparation, runtime, failed work, storage and cleanup, before and after credits. Unknown charges use null. Zero verified patches or missing charges produce a null ratio. A known subtotal can still be shown. The tool counts common attempts among supplied providers. It does not score code, generate trials, authenticate usage records, establish eligibility or choose a winner.
