# Reproduce Tangle’s first-command time

Open the [benchmark](../BENCH-PAGE.html) locally or read the [text version](../BENCH-PAGE.md). The timings come from automated checks against Tangle’s production Firecracker service. The replay runs offline without credentials. The optional repair below uses a funded Tangle account.

## Check the numbers in a minute

Unzip the download. From its top directory, run the following with Python 3.11 or later. The first command is an optional integrity check on Linux.

```sh
sha256sum -c SHA256SUMS
cd bench
python3 public.py --deadline-ms 1000
python3 public.py --deadline-ms 720
```

The first replay should match [reanalysis.json](reanalysis.json). Eight of ten verified first commands finished within one second. At 720 ms the count is five. [public.py](public.py) checks the SHA-256 digests of [observations.csv](observations.csv) and [collector.json](collector.json) and checks each sample size, regional split, maximum and median against the collector. It uses only the Python standard library. Choose any nonnegative whole number of milliseconds. A result exactly on the deadline counts.

## How the sample was selected

1. The [Tangle feed](https://facts.tangle.tools/sandbox.json) changes. This extract uses the December 17, 2026 snapshot published at 16:02:42.632 UTC, SHA-256 `e0af20bab822b66ff756b8734f11bf6c549dbc2e0865c24a888912e930dcd12f` after decompression. The seven-day window ends at 00:27:48.747 UTC that day. Its first observation dates to December 15. The site collector at revision `830f6ca87594ba896776ef22da22115c4a29b775` found 1,037 observations across all operations in three runs. It retained 861 after excluding 161 with unverified release state, 12 disturbed by a change and three stalled on the client.
2. The CSV projects the create, first-command and plain lifecycle journeys. Its 164 records include updates to earlier measurements. Keep clean, non-skipped records, remove client stalls, then keep one record per fingerprint. Of 15 distinct first-command measurements, five have only unverified versions. Ten qualified. The replay checks this against the measurement IDs. All three operations together yield 79 timings.
3. Use positive durations rounded to the nearest millisecond. Take observation number `ceil(n / 2)` in ascending order, counting from one. For the first command this yields 720 ms. The average of items five and six is 727 ms. The nine European observations and one US observation do not support a regional comparison or a reliable tail estimate.

| Operation | What the clock covers | Caution |
|---|---|---|
| Create | Provisioning across several scenarios | Two scenarios recorded a time but failed another check. |
| First command | Client starts creation through successful exit of `true` | The 298 ms create median here is specific to these ten rows. No checkout or agent work is timed. |
| Resume | Resume request through the running state | File verification follows. |

If you have the exact decompressed feed, [extract.py](extract.py) regenerates the CSV from the original compact JSON. The live URL rotates. A different snapshot can produce different rows.

```sh
python3 extract.py feed.json 2026-12-10T00:27:48.747Z 2026-12-17T00:27:48.747Z > replay.csv
cmp replay.csv observations.csv
```

These observations describe this window. No matched cross-provider trials contributed to the table. The plan limits describe how long a job can run and how many sandboxes may run concurrently. The [Platform record](entitlement.json) projects the Pay as you go row from the public plan response. It contains the observation time and the concurrent limit. No trial measured that ceiling.

## Try the repair on Tangle

Copy [review.mjs](review.mjs) into a clean directory. With Node.js 24, install the pinned SDK and set `TANGLE_API_KEY` in the client environment. The key needs Sandbox access and permission to use a coding model through Tangle Router. The [quickstart](https://docs.tangle.tools/sandbox/quickstart) explains account setup. The [first top-up](https://tangle.tools/pricing/) starts at $5.

```sh
npm install @tangle-network/sandbox@1.0.1133
node review.mjs
```

This starts a real Firecracker sandbox and runs OpenCode on a pinned public demo. The [hard $2 cap](https://docs.tangle.tools/sandbox/cost) covers compute and Tangle Router calls for this sandbox. External provider bills fall outside it. A run can exhaust its budget or fail. The client refuses to overwrite an existing `fix.patch` and requests deletion in a `finally` block. Check for leftover resources after interruptions.

If the script stops with “No model ran”, the SDK reported `run.synthetic`. In that case a successful response came from an echo model that cannot edit files. Check the key’s model permissions before retrying. The script rejects that result before requesting a diff. A successful prompt alone cannot establish that the repair worked.

Review the proposed diff as untrusted data. Accept only the expected regular file at `packages/shared/src/dates.js` with unchanged permissions. Use a separate disposable verifier at the same commit, with no publishing rights and no outbound network. Run this check there before and after applying the reviewed patch.

```sh
TZ=America/New_York node --input-type=module <<'JS'
import { dayKey } from "./packages/shared/src/dates.js";
console.log(dayKey(new Date("2026-01-02T02:30:00Z")));
JS
```

Compare the output on the client. The original prints `2026-01-01`. Require `2026-01-02` after the edit, even if the checkout’s own test command prints success. Require human approval before a separate publisher uses the patch.

## Bring your own keys

The [optional customer harness](harness/README.md) supports separate lifecycle trials and a cost ledger. It defaults to offline checks. Run it only where your account terms and authorization allow the work. No customer keys or private results are needed for the historical replay.
