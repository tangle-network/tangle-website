import assert from 'node:assert/strict';
import test from 'node:test';
import { datePage, pageHash, pageText, priorDates } from './lib/page-dates.mjs';

const page = (main, chrome = 'nav') => `<html><head><script>x()</script></head><body><nav>${chrome}</nav><main class="a">${main}</main><footer>${chrome}</footer></body></html>`;

test('a page hashes on the text a reader sees in <main>, not on chrome, scripts or asset names', () => {
  assert.equal(pageText(page('<h1>Run  agents</h1><script>track()</script><p>for hours</p>')), 'Run agents for hours');
  assert.equal(pageHash(page('<p>same</p>', 'nav v1')), pageHash(page('<p>same</p>', 'nav v2')));
  assert.equal(pageHash(page('<p class="x-1a2b">same</p>')), pageHash(page('<p class="x-9f8e">same</p>')));
  assert.notEqual(pageHash(page('<p>$0.05 an hour</p>')), pageHash(page('<p>$0.04 an hour</p>')));
});

test('a page keeps its date until its text changes, and a new or changed page is dated the build day', () => {
  const prior = { state: 'known', pages: { '/a/': { hash: 'h1', date: '2026-12-01' }, '/b/': { hash: 'h2', date: null } } };
  assert.deepEqual(datePage(prior, '/a/', 'h1', '2026-12-19'), { entry: { hash: 'h1', date: '2026-12-01' }, announce: false });
  assert.deepEqual(datePage(prior, '/a/', 'h9', '2026-12-19'), { entry: { hash: 'h9', date: '2026-12-19' }, announce: true });
  assert.deepEqual(datePage(prior, '/b/', 'h2', '2026-12-19'), { entry: { hash: 'h2', date: null }, announce: false });
  assert.deepEqual(datePage(prior, '/new/', 'h3', '2026-12-19'), { entry: { hash: 'h3', date: '2026-12-19' }, announce: true });
  // A post's own date always wins, changed or not.
  assert.deepEqual(datePage(prior, '/a/', 'h9', '2026-12-19', '2026-11-30'), { entry: { hash: 'h9', date: '2026-11-30' }, announce: true });
});

test('the first deploy claims no date and announces every page; an unread record dates and announces nothing', () => {
  assert.deepEqual(datePage({ state: 'first', pages: {} }, '/a/', 'h1', '2026-12-19'), { entry: { hash: 'h1', date: null }, announce: true });
  assert.deepEqual(datePage({ state: 'unavailable', pages: {} }, '/a/', 'h1', '2026-12-19'), { entry: { hash: 'h1', date: null }, announce: false });
});

test('the previous record is read from the served file, a 404 is the first deploy, and failures are unavailable', async () => {
  const answer = (status, body) => async () => new Response(body, { status });
  const record = JSON.stringify({ version: 1, pages: { '/a/': { hash: 'h1', date: null } } });
  assert.deepEqual(await priorDates('https://x', { fetchImpl: answer(200, record) }), { state: 'known', pages: { '/a/': { hash: 'h1', date: null } } });
  assert.deepEqual(await priorDates('https://x', { fetchImpl: answer(404, 'missing') }), { state: 'first', pages: {} });
  assert.deepEqual(await priorDates('https://x', { fetchImpl: answer(200, '<html>not the record</html>') }), { state: 'unavailable', pages: {} });
  let calls = 0;
  const refused = async () => { calls += 1; throw new TypeError('fetch failed'); };
  assert.deepEqual(await priorDates('https://x', { fetchImpl: refused }), { state: 'unavailable', pages: {} });
  assert.equal(calls, 3);
});
