// Compare the shipped text with the snapshot, including collapsed examples and machine-readable pages.
// check-public.mjs checks /benchmarks/ itself. A dated post or a recorded session has its own measurements.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatSpanDuration as time } from '@tangle-network/charts';
import { oneEach } from '../src/data/benchmarks/measures.mjs';
import { recordDates } from '../src/data/benchmarks/timing.mjs';
import { extractCopy } from './extract-copy.mjs';

const read = (path) => readFileSync(path, 'utf8');
const bench = JSON.parse(read('src/data/benchmarks/sandbox.json'));
const compare = JSON.parse(read('src/data/compare.json'));
const create = bench.headline.find(h => h.label === 'New sandbox');
const agents = bench.panels.find(p => p.title === 'First reply, from create').rows;
const dates = recordDates(bench.window);
const passed = recordDates(bench.passed_window);
const { passed: ok, attempts } = bench.passed.find(p => p.label === 'Create matrix');
const allPassed = `${ok === attempts ? 'All' : `${ok} of`} ${attempts} runs of our create test passed`;

// Check the statistic, value and run count together so two agents cannot trade results.
function result({ p50, p95, max, n }) {
  const median = `a median of ${time(p50)}`;
  assert.ok(Number.isInteger(n) && n > 0);
  const tail = n < 20 ? `maximum of ${time(max)}` : `p95 of ${time(p95)}`;
  return `${median} and a ${tail} across ${n} ${n === 1 ? 'run' : 'runs'}`;
}
const reply = (name) => result(agents.find(r => r.label === name));
const created = `${result(create)}, ${oneEach}`;
const creation = `Sandbox creation had ${created}`;
const table = `${creation} (${dates}). ${allPassed} (${passed}).`;
const expected = new Map([
  ['compare.md', [table]],
]);
for (const ext of ['.md', '/index.html']) {
  expected.set(`compare/ai-agent-sandbox-providers${ext}`, [created.replace(/^a m/, 'M')]);
}
for (const file of ['llms.txt', 'llms-full.txt']) {
  expected.set(file, [
    `Production benchmarks (${recordDates(bench.window, 'iso')}). ${bench.window.samples.toLocaleString('en-US')} measurements from ${bench.window.runs} test-suite`,
    `First replies used ${bench.reply_models.join(' and ')}`,
    ...bench.headline.slice(0, 3).map(h => `${h.label} had ${result(h)}.`),
  ]);
}
for (const ext of ['.md', '/index.html']) {
  expected.set(`guides/claude-code-codex-cloud-spend-cap${ext}`, [
    `from sandbox creation (${dates}).`, ...['Claude Code', 'Codex'].map(name => `${name} had ${reply(name)}.`),
  ]);
  expected.set(`guides/cheapest-sandbox-per-vcpu-hour${ext}`, [
    `${allPassed} (benchmarks, ${passed}).`,
    `${creation} (benchmarks, ${dates}).`,
  ]);
}
for (const name of ['Claude Code', 'Codex', 'OpenCode']) {
  const { p50, n } = agents.find(r => r.label === name);
  const file = 'guides/claude-code-codex-one-api.md';
  expected.set(file, [...(expected.get(file) ?? []), `| ${name} | \`${name.toLowerCase().replace(' ', '-')}\` | ${time(p50)} | ${n} |`]);
}
for (const { slug, sell } of [{ slug: '', sell: compare.index }, ...compare.rivals]) {
  const agent = sell.code.agent;
  if (agent) expected.set(`compare/${slug ? slug + '/' : ''}index.html`, [
    `${agent} starts in a median of ${time(agents.find(r => r.label === agent).p50)} (${dates}), before the model’s own time.`,
  ]);
}

test('public speed claims agree with src/data/benchmarks/sandbox.json', () => {
  const problems = [];
  const files = readdirSync('dist/client', { recursive: true }).filter(file =>
    /\.(html|md|txt)$/.test(file) && !/^(?:_|recordings\/|benchmarks\/)/.test(file));
  for (const file of new Set([...files, ...expected.keys()])) {
    const raw = read('dist/client/' + file);
    const html = file.endsWith('.html');
    let copy = html ? extractCopy(raw).replace(/ \[[^\]\n]+\]/g, '') : raw.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    if (html) {
      for (const meta of raw.matchAll(/<meta [^>]*description"[^>]*content="([^"]+)"/g)) copy += '\n' + meta[1];
    }
    copy = copy.replace(/[ \t]+/g, ' ');
    const claims = [...(expected.get(file) ?? [])];
    if (html && copy.includes('Published startup figure')) claims.push(table);
    for (const claim of claims) {
      if (!copy.includes(claim)) problems.push(`${file} should say "${claim}"`);
      copy = copy.replace(claim, '');
    }
    // Catch a second, stale figure even if the expected one is also present. Ignore rivals' own times.
    for (const line of copy.split(/[\n|]/)) {
      // Dated articles retain their own measurements. Only check claims they make about current speeds.
      if (file.startsWith('blog/') && !/\b(today|current|currently|latest|now|this week)\b/i.test(line)) continue;
      if (/\b(starts in|new sandbox|sandbox creation|first (?:agent )?reply|first command|p50|p95)\b/i.test(line)
          && /\b\d+(?:\.\d+)? ?(?:ms|s|seconds?)\b/.test(line)) problems.push(`${file} has an unchecked timing: ${line.slice(0, 180)}`);
    }
  }
  assert.deepEqual(problems, []);
});
