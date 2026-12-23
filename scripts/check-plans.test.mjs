import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparePlans, comparisonProblems, featureCells, firstTopupProblems, renderedLimitProblems, renderedPlanProblems } from './check-plans.mjs';
import { SHARED_LIMIT_ROWS, payGoLimits, planLimits } from '../src/data/plan-limits.mjs';
import { FEATURE_WORDING, PLANS, comparisonRows, planPrice, shownFeatures } from '../src/data/plans.mjs';

// The plans the way PlanTable renders them: a card per plan with its price, then each feature in its wording.
function page(edit = (wording) => wording) {
  return `<ol>${PLANS.map((plan) => `<li data-plan="${plan.id}"><h3>${plan.name}</h3><p>${planPrice(plan)}</p><ul>${shownFeatures(plan).map(({ feature, text }) => `<li data-astro-cid-x data-plan-feature="${feature}">${edit(text, feature)}</li>`).join('')}</ul></li>`).join('')}</ol>`;
}

test('the rendered plans pass', () => {
  assert.deepEqual(renderedPlanProblems(page()), []);
  assert.equal(featureCells(page()).length, PLANS.reduce((n, plan) => n + shownFeatures(plan).length, 0));
});

function table(rows = comparisonRows()) {
  const head = PLANS.map((plan) => `<th data-plan="${plan.id}"><a>${plan.name}<svg></svg></a></th>`).join('');
  const body = rows.map(({ id, label, cells }) =>
    `<tr data-plan-row="${id}"><th>${label}</th>${cells.map(({ text, feature }) =>
      `<td${feature ? ` data-plan-feature="${feature}"` : ''}>${text}</td>`).join('')}</tr>`).join('');
  return `<table data-plan-table=""><thead><tr><th>Plan</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

test('the comparison splits allowances and overage terms without losing a plan condition', () => {
  assert.deepEqual(comparisonProblems(table()), []);
  const row = (id) => comparisonRows().find((r) => r.id === id).cells.map((c) => c.text);
  assert.deepEqual(row('concurrent'), ['100', 'No plan limit', 'No plan limit']);
  assert.deepEqual(row('runningDisk'), ['1,000 GiB', '1,000 GiB', 'No plan limit']);
  assert.deepEqual(row('egress'), ['100 GiB', '2 TB', '2 TB']);
  assert.deepEqual(row('overage'), ['Blocked', '$0.05/GB', '$0.04/GB']);
  assert.throws(() => comparisonRows([{ ...PLANS[0], features: [...PLANS[0].features, 'Priority support'] }]), /comparison rows/);
});

test('wrong columns fail even when every price and feature is on the page', () => {
  for (const id of ['price', 'credit', 'snapshots', 'overage']) {
    const rows = comparisonRows();
    const { cells } = rows.find((row) => row.id === id);
    [cells[1], cells[2]] = [cells[2], cells[1]];
    assert.equal(comparisonProblems(table(rows)).length, 2);
  }
  assert.ok(comparisonProblems(table().replace('data-plan="pro"', 'data-plan="free"')).length);
  assert.ok(comparisonProblems(table().replace('Blocked', 'Free')).length);
  assert.ok(comparisonProblems(table().replace('Snapshots per sandbox', 'Snapshots')).length);
  assert.ok(comparisonProblems(table().replace('No plan limit', 'Unlimited')).length);
});

test('a feature printed differently from the plan fails', () => {
  const html = page((text) => (text === '10 snapshots per sandbox' ? '12 snapshots per sandbox' : text));
  assert.deepEqual(renderedPlanProblems(html).filter((p) => p.startsWith('the element')), ['the element for "10 snapshots per sandbox" prints "12 snapshots per sandbox", not "10 snapshots per sandbox"']);
});

test('a feature that drops its condition fails', () => {
  const html = page((text) => text.replace(', never charged', ''));
  assert.equal(renderedPlanProblems(html).length > 0, true);
});

test('a feature no plan states fails, and so does a missing one', () => {
  const html = page().replace('data-plan-feature="3 snapshots per sandbox"', 'data-plan-feature="30 snapshots per sandbox"');
  assert.deepEqual(renderedPlanProblems(html).filter((p) => !p.startsWith('the element')).sort(), [
    'an element names "30 snapshots per sandbox", which no plan states',
    'the page has 0 element(s) for "3 snapshots per sandbox", the plans state it 1 time(s)',
  ]);
});

test('a page that leaves a plan out fails', () => {
  assert.equal(renderedPlanProblems(page().replace('data-plan="pro"', 'data-x="pro"')).some((p) => p.includes('no plan card for pro')), true);
});

test('a concurrency line is worded "at a time", and the served words or "unlimited" on the page fail', () => {
  assert.equal(FEATURE_WORDING.get('Unlimited sandboxes'), 'No plan limit on sandboxes at a time');
  assert.equal(FEATURE_WORDING.get('100 concurrent sandboxes, up to 1,000 GiB of disk across running sandboxes'), '100 sandboxes at a time, within 1,000 GiB of disk across them');
  assert.equal(PLANS.some((plan) => plan.features.includes('Unlimited sandboxes')), true);
  assert.deepEqual(renderedPlanProblems(page()), []);
  assert.equal(renderedPlanProblems(page((text) => (text === 'No plan limit on sandboxes at a time' ? 'Unlimited sandboxes' : text))).length > 0, true);
  assert.equal(renderedPlanProblems(page().replace('</ol>', '<p>Run unlimited agents</p></ol>')).some((p) => p.includes('unlimited')), true);
});

test('a matching feature line cannot hide a different numeric limit', () => {
  const data = PLANS.map((p) => ({ ...p, isPopular: p.popular, limits: { concurrent: p.id === 'free' ? 100 : -1 } }));
  assert.deepEqual(comparePlans({ data }), []);
  data.find((p) => p.id === 'free').limits.concurrent = 1;
  assert.match(comparePlans({ data })[0], /free\.limits\.concurrent/);
});

test('the shared limits print once and must match what the served limits say', () => {
  const sandbox = { plans: {
    free: { cpuCores: 2, memoryGB: 2, diskGB: 50, maxSnapshots: 3, maxAgentRunSeconds: 172800 },
    pro: { cpuCores: 8, memoryGB: 16, diskGB: 256, maxSnapshots: 10, maxAgentRunSeconds: 172800 },
    enterprise: { cpuCores: 12, memoryGB: 32, diskGB: 512, maxSnapshots: 25, maxAgentRunSeconds: 172800 },
  } };
  const platform = { data: [{ id: 'free', limits: { concurrent: 100 } }, { id: 'pro', limits: { concurrent: -1 } }, { id: 'enterprise', limits: { concurrent: -1 } }] };
  const limits = planLimits(sandbox, platform);
  assert.equal(payGoLimits(limits).capacity, '100 sandboxes');
  assert.equal(payGoLimits([{ ...limits[0], concurrent: 1 }]).capacity, 'one sandbox');
  assert.throws(() => payGoLimits([{ ...limits[0], concurrent: -1 }]), /positive sandbox count/);
  const shown = (edit = (t) => t) => edit(SHARED_LIMIT_ROWS.map(([row, , cell]) => `<b data-limit="${row}">${cell(limits[0])}</b>`).join('\n'));
  assert.deepEqual(renderedLimitProblems(shown(), limits), []);
  assert.equal(shown().includes('>48 hours<'), true);
  assert.equal(renderedLimitProblems(shown((t) => t.replace('>48 hours<', '>24 hours<')), limits).length, 1);
  assert.equal(renderedLimitProblems('', limits).length, 1);
  assert.equal(renderedLimitProblems(`${shown()}<b data-limit="agent-run">48 hours</b>`, limits).length, 1);
  assert.equal(renderedLimitProblems(`${shown()}<b data-limit="vcpu">2</b>`, limits).length, 1);
  const differing = limits.map((l, i) => (i === 0 ? { ...l, maxAgentRunSeconds: 3600 } : l));
  assert.equal(renderedLimitProblems(shown(), differing).length, 1);
  assert.throws(() => planLimits({ plans: {} }, platform));
});

test('built files must state the first top-up the rate card serves', () => {
  const said = (amount) => `<td>None. A new account starts with no credit, so its first sandbox create is refused until you add prepaid credit, from ${amount}</td>`;
  const files = (amount) => [['compare/e2b/index.html', said(amount)], ['llms.txt', `${said(amount)}.`], ['guides/x.md', 'no credit question here']];
  assert.deepEqual(firstTopupProblems(files('$5'), 5), []);
  assert.equal(firstTopupProblems(files('$1'), 5).length, 4);
  assert.equal(firstTopupProblems([['compare.md', 'no amount'], ['guides/y.md', 'A new account starts with no credit.']], 5).length, 2);
});
