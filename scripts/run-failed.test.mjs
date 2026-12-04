import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runFailed } from './run-failed.mjs';

// The real runAll call from the mix-models recording of 2 Dec 2026: two agents completed, one failed on a model the key did not allow.
const recorded = JSON.parse(readFileSync(new URL('./fixtures/runs/failed-fleet-run-all.json', import.meta.url), 'utf8'));

test('a failed agent inside a runAll result fails the recording', () => {
  assert.equal(runFailed(recorded), true);
});

test('a runAll whose agents all completed passes', () => {
  const completed = { ...recorded, result: recorded.result.filter((agent) => agent.status === 'completed') };
  assert.equal(completed.result.length, 2);
  assert.equal(runFailed(completed), false);
});

test('a call that threw fails the recording', () => {
  assert.equal(runFailed({ kind: 'call', error: { message: 'boom' } }), true);
});

test('a cancelled agent inside a runAll result is not a failed task', () => {
  const cancelled = {
    kind: 'call',
    result: [{ agentId: 'a', status: 'cancelled', result: { success: false, status: 'failed', error: 'stream ended' } }],
  };
  assert.equal(runFailed(cancelled), false);
});
