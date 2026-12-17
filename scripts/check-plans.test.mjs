import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featureCells, firstTopupProblems, renderedLimitProblems, renderedPlanProblems } from './check-plans.mjs';
import { PLAN_TABLE_ROWS, planLimits } from '../src/data/plan-limits.mjs';
import { PLANS, planPrice } from '../src/data/plans.mjs';

// The plans the way PlanTable renders them: a card per plan with its price, then each feature whole.
function page(text = (feature) => feature) {
  return `<ol>${PLANS.map((plan) => `<li data-plan="${plan.id}"><h3>${plan.name}</h3><p>${planPrice(plan)}</p><ul>${plan.features.map((feature) => `<li data-astro-cid-x data-plan-feature="${feature}">${text(feature)}</li>`).join('')}</ul></li>`).join('')}</ol>`;
}

test('the rendered plans pass', () => {
  assert.deepEqual(renderedPlanProblems(page()), []);
  assert.equal(featureCells(page()).length, PLANS.reduce((n, plan) => n + plan.features.length, 0));
});

test('a feature printed differently from the plan fails', () => {
  const html = page((feature) => (feature === '10 snapshots per sandbox' ? '12 snapshots per sandbox' : feature));
  assert.deepEqual(renderedPlanProblems(html).filter((p) => p.startsWith('the element')), ['the element for "10 snapshots per sandbox" prints "12 snapshots per sandbox"']);
});

test('a feature that drops its condition fails', () => {
  const html = page((feature) => feature.replace(', never charged', ''));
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

test('the plans must print exactly what the served limits say', () => {
  const sandbox = { plans: {
    free: { cpuCores: 2, memoryGB: 2, diskGB: 50, maxSnapshots: 3, maxAgentRunSeconds: 21600 },
    pro: { cpuCores: 8, memoryGB: 16, diskGB: 256, maxSnapshots: 10, maxAgentRunSeconds: 21600 },
    enterprise: { cpuCores: 12, memoryGB: 32, diskGB: 512, maxSnapshots: 25, maxAgentRunSeconds: 21600 },
  } };
  const platform = { data: [{ id: 'free', limits: { concurrent: 1 } }, { id: 'pro', limits: { concurrent: -1 } }, { id: 'enterprise', limits: { concurrent: -1 } }] };
  const limits = planLimits(sandbox, platform);
  const table = (edit = (t) => t) => edit(PLAN_TABLE_ROWS.map(([row, , cell]) => limits.map((l) => `<dd data-limit="${row}:${l.id}">${cell(l)}</dd>`).join('')).join('\n'));
  assert.deepEqual(renderedLimitProblems(table(), limits), []);
  assert.equal(table().includes('>6 hours<'), true);
  assert.equal(renderedLimitProblems(table((t) => t.replace('>256 GiB<', '>100 GiB<')), limits).length, 1);
  assert.equal(renderedLimitProblems(table((t) => t.replace(/<dd[^>]*data-limit="vcpu:pro"[^>]*>8<\/dd>/, '')), limits).length, 1);
  assert.throws(() => planLimits({ plans: {} }, platform));
});

test('built files must state the first top-up the rate card serves', () => {
  const said = (amount) => `<td>None. A new account starts with no credit, so its first sandbox create is refused until you add prepaid credit, from ${amount}</td>`;
  const files = (amount) => [['compare/e2b/index.html', said(amount)], ['llms.txt', `${said(amount)}.`], ['guides/x.md', 'no credit question here']];
  assert.deepEqual(firstTopupProblems(files('$5'), 5), []);
  assert.equal(firstTopupProblems(files('$1'), 5).length, 4);
  assert.equal(firstTopupProblems([['compare.md', 'no amount'], ['guides/y.md', 'A new account starts with no credit.']], 5).length, 2);
});
