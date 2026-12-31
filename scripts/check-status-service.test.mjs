import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { checkService } from './check-status-service.mjs';
import { answered } from '../src/lib/status-history.ts';

// A real server on this machine that answers the way Router's health address does, or breaks off after the headers.
async function check(handler) {
  const server = createServer(handler);
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  try {
    return await checkService({ checkUrl: `http://127.0.0.1:${server.address().port}/`, jsonStatusField: 'status', jsonStatusValue: 'ok' });
  } finally {
    server.closeAllConnections();
    await new Promise((closed) => server.close(closed));
  }
}
const begin = (response) => {
  response.writeHead(200, { 'content-type': 'application/json' });
  response.write('{"status":');
};

test('a whole answer counts as answered, whatever it says about the service', async () => {
  for (const [body, ok] of [['{"status":"ok"}', true], ['{"status":"partial"}', false]]) {
    const row = await check((_, response) => response.end(body));
    assert.equal(row.ok, ok);
    assert.equal(answered(row), true);
  }
});

test('a 200 whose body breaks off is not an answer', async () => {
  const row = await check((_, response) => { begin(response); setTimeout(() => response.destroy(), 50); });
  assert.deepEqual([row.httpStatus, row.ok, row.reason], [200, false, 'network error']);
  assert.equal(answered(row), false);
});

test('a 200 whose body never ends is not an answer', async () => {
  const row = await check((_, response) => begin(response));
  assert.deepEqual([row.httpStatus, row.ok, row.reason], [200, false, 'timeout']);
  assert.equal(answered(row), false);
});
