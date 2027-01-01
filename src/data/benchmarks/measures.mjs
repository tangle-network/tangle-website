// What each start-time number on /benchmarks counts, in the words the page, llms.txt and the homepage share.
//
// New sandbox (the headline, journey `sandbox_create`, `provision_ms`) times the create in tests that make one sandbox
// each (agent-container tests/harness/scenarios/journey-flows.ts: code-and-search, persistence-smoke, the public critical
// path, the semantic journey), from the create request until the sandbox reports running.
// Create in "Lifecycle, base image" (journey `lifecycle_waterfall`, profile `plain`, `create_ms`) is the first step of a
// chain that then snapshots, stops, resumes, restores, branches and deletes, and a full lane runs eight chains at once
// (agent-container tests/harness/src/full-policy.ts FULL_ROW_CONCURRENCY), so creates land on a host together. In the
// 10-17 Dec 2026 window every one of its 383 creates carries `chains_at_once: 8` and 320 had another create in the same
// step on its host: a median of 382 ms with none, rising to 2.8 s with five. 336 of the 383 came from one us1 run (median
// 2.0 s); the other 47, from four runs, had medians of 261 to 414 ms. That is why the headline counts the one-sandbox
// tests rather than the larger lifecycle sample.
// The desktop-image chart gets no such note: its chains ran three to eight at once in that window, and its creates with
// no other create on the host still had a median of 1.7 s, so shared hosts are not why it reads slower.
export const NEW_SANDBOX = 'New sandbox';
export const oneEach = 'in tests that make one sandbox each';
export const newSandboxMeasures = `Timed from the create request to a running sandbox, ${oneEach}.`;
export const LIFECYCLE_NOTE_UNDER = 'Lifecycle, base image';
export const lifecycleCreateMeasures = 'Create is the first step of this chain. Eight chains run at once and share hosts';
// Added only while the chart's Create median is above the headline's, so a quieter pull cannot print a false comparison.
export const lifecycleCreateSlower = `so Create reads slower here than ${NEW_SANDBOX} above`;
