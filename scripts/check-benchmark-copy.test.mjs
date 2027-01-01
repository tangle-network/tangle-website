// Compare the shipped text with the snapshot, including collapsed examples and machine-readable pages.
// check-public.mjs checks /benchmarks/ itself. A dated post or a recorded session has its own measurements.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatSpanDuration as time } from '@tangle-network/charts';
import { lifecycleSentence } from '../src/data/benchmarks/lifecycle.mjs';
import { oneEach } from '../src/data/benchmarks/measures.mjs';
import { KINDS, startLabel, startRows } from '../src/data/benchmarks/starts.mjs';
import { WHEN, recordDates } from '../src/data/benchmarks/timing.mjs';
import { extractCopy } from './extract-copy.mjs';

const read = (path) => readFileSync(path, 'utf8');
const bench = JSON.parse(read('src/data/benchmarks/sandbox.json'));
const compare = JSON.parse(read('src/data/compare.json'));
const list = (items) => items.slice(0, -1).join(', ') + (items.length > 1 ? ' and ' : '') + (items.at(-1) ?? '');
const replies = (name) => KINDS.flatMap(start => (bench.panels.find(p => p.title === startLabel('First reply, from create', start))?.rows ?? [])
  .filter(r => r.label === name).map(r => ({ ...r, start })));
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
// Each kind of start has its own number, and a text that gives one gives all. Nothing recorded: no sentence.
const each = (rows) => list(rows.map(r => `${result(r)} ${WHEN[r.start]}`));
const created = each(startRows(bench.headline, 'New sandbox'));
const creation = created && `Sandbox creation had ${created}, ${oneEach}`;
const table = `${creation && `${creation} (${dates}). `}${allPassed} (${passed}).`;
const expected = new Map([
  ['compare.md', [table, lifecycleSentence]],
]);
for (const ext of ['.md', '/index.html']) {
  if (created) expected.set(`compare/ai-agent-sandbox-providers${ext}`, [`${created}, ${oneEach}`.replace(/^a m/, 'M')]);
}
for (const file of ['llms.txt', 'llms-full.txt']) {
  expected.set(file, [
    `Production benchmarks (${recordDates(bench.window, 'iso')}). ${bench.window.samples.toLocaleString('en-US')} measurements from ${bench.window.runs} test-suite`,
    `First replies used ${bench.reply_models.join(' and ')}`, lifecycleSentence,
    ...['New sandbox', 'First command', 'First reply, all agents'].map(label => [label, each(startRows(bench.headline, label))]).filter(([, words]) => words).map(([label, words]) => `${label} had ${words}.`),
  ]);
}
for (const ext of ['.md', '/index.html']) {
  expected.set(`guides/claude-code-codex-cloud-spend-cap${ext}`, [
    `from sandbox creation (${dates}).`, ...['Claude Code', 'Codex'].filter(name => replies(name).length).map(name => `${name} had ${each(replies(name))}.`),
  ]);
  expected.set(`guides/cheapest-sandbox-per-vcpu-hour${ext}`, [
    `${allPassed} (benchmarks, ${passed}).`,
    ...(creation ? [`${creation} (benchmarks, ${dates}).`] : []),
  ]);
}
for (const { slug, sell } of [{ slug: '', sell: compare.index }, ...compare.rivals]) {
  const agent = sell.code.agent;
  const medians = agent ? list(replies(agent).map(r => `${time(r.p50)} ${WHEN[r.start]}`)) : '';
  if (medians) expected.set(`compare/${slug ? slug + '/' : ''}index.html`, [
    `${agent} starts in a median of ${medians} (${dates}), before the model’s own time.`,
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
    if (html && copy.includes('Published startup figure')) claims.push(table, lifecycleSentence);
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
