// What each start-time number on /benchmarks counts, in the words the page, llms.txt and the homepage share.
//
// New sandbox (the headline, journey `sandbox_create`, `provision_ms`) times the create in tests that make one sandbox
// each (agent-container tests/harness/scenarios/journey-flows.ts: code-and-search, persistence-smoke, the public critical
// path, the semantic journey), from the create request until the sandbox reports running.
export const NEW_SANDBOX = 'New sandbox';
export const oneEach = 'in tests that make one sandbox each';
export const newSandboxMeasures = `Timed from the create request to a running sandbox, ${oneEach}.`;
