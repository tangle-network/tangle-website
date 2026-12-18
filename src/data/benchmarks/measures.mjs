// What each start-time number on /benchmarks counts, in the words the page, llms.txt and the homepage share.
//
// New sandbox (the headline, journey `sandbox_create`, `provision_ms`) times the create in tests that make one sandbox
// each (agent-container tests/harness/scenarios/journey-flows.ts: code-and-search, persistence-smoke, the public critical
// path, the semantic journey), from the create request until the sandbox reports running.
// Create in the Lifecycle charts (journey `lifecycle_waterfall`, `create_ms`) is the first step of a chain that then
// snapshots, stops, resumes, restores, branches and deletes, and a full lane runs eight chains at once
// (agent-container tests/harness/src/full-policy.ts FULL_ROW_CONCURRENCY; every record carries `chains_at_once: 8`), so
// creates land on a host together. In the 10-17 Dec 2026 window 336 of its 383 plain creates came from one us1 run in
// which up to five creates shared a host at the same moment (median 2.0 s); the other 47, from four runs, had medians of
// 261 to 414 ms. That is why the headline counts the one-sandbox tests rather than the larger lifecycle sample.
export const NEW_SANDBOX = 'New sandbox';
export const newSandboxMeasures = 'Timed from the create request to a running sandbox, in tests that make one sandbox each.';
// Printed once, under the first lifecycle chart, and true of both.
export const LIFECYCLE_NOTE_UNDER = 'Lifecycle, base image';
export const lifecycleCreateMeasures = 'Create in both lifecycle charts is the first step of a chain, '
  + 'timed while eight chains run at once and share hosts, so it reads slower than New sandbox above.';
