import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featureCells, firstTopupProblems, renderedLimitProblems, renderedMatrixProblems } from './check-plans.mjs';
import { LIMIT_ROWS, planLimits } from '../src/data/plan-limits.mjs';
import { PLANS, featureCellText, planPrice } from '../src/data/plans.mjs';

// A homepage the way PlanMatrix renders it: a column per plan, then a cell per feature.
function page(cellText = featureCellText) {
  const head = PLANS.map((plan) => `<div class="cell" data-plan="${plan.id}"><div class="pp">${planPrice(plan)}</div></div>`).join('');
  const rows = PLANS[0].features.map((_, i) => PLANS.map((plan) => {
    const feature = plan.features[i];
    const [figure, ...condition] = cellText(feature).split(/ (?=then|refused)/);
    return `<div class="cell" role="cell" data-astro-cid-x data-plan-feature="${feature}"><div class="val">${figure}</div>${condition.length ? `<p class="txt">${condition.join(' ')}</p>` : ''}</div>`;
  }).join('')).join('');
  return `<div class="matrix">${head}${rows}</div>`;
}

test('the rendered matrix passes', () => {
  assert.deepEqual(renderedMatrixProblems(page()), []);
  assert.equal(featureCells(page()).length, PLANS.length * PLANS[0].features.length);
});

test('a cell whose figure does not match its feature fails', () => {
  const html = page((feature) => (feature === '10 snapshots per sandbox' ? '12' : featureCellText(feature)));
  assert.deepEqual(renderedMatrixProblems(html), ['the cell for "10 snapshots per sandbox" prints "12", not "10"']);
});

test('a cell that drops its condition fails', () => {
  const html = page((feature) => featureCellText(feature).replace(', never charged', '').replace(' refused beyond it', ''));
  assert.equal(renderedMatrixProblems(html).length, 1);
});

test('a feature no plan states fails, and so does a missing one', () => {
  const html = page().replace('data-plan-feature="3 snapshots per sandbox"', 'data-plan-feature="30 snapshots per sandbox"');
  assert.deepEqual(renderedMatrixProblems(html).sort(), [
    'a cell names "30 snapshots per sandbox", which no plan states',
    'the page has 0 cell(s) for "3 snapshots per sandbox", the plans state it 1 time(s)',
  ]);
});

test('the /pricing limits table must print exactly what the served limits say', () => {
  const sandbox = { plans: {
    free: { cpuCores: 2, memoryGB: 2, diskGB: 50, maxSnapshots: 3, maxAgentRunSeconds: 21600 },
    pro: { cpuCores: 8, memoryGB: 16, diskGB: 256, maxSnapshots: 10, maxAgentRunSeconds: 21600 },
    enterprise: { cpuCores: 12, memoryGB: 32, diskGB: 512, maxSnapshots: 25, maxAgentRunSeconds: 21600 },
  } };
  const platform = { data: [{ id: 'free', limits: { concurrent: 1 } }, { id: 'pro', limits: { concurrent: -1 } }, { id: 'enterprise', limits: { concurrent: -1 } }] };
  const limits = planLimits(sandbox, platform);
  const table = (edit = (t) => t) => edit(LIMIT_ROWS.map(([row, , cell]) => limits.map((l) => `<td class="num" data-limit="${row}:${l.id}">${cell(l)}</td>`).join('')).join('\n'));
  assert.deepEqual(renderedLimitProblems(table(), limits), []);
  assert.equal(table().includes('>No limit<'), true);
  assert.equal(table().includes('>6 hours<'), true);
  assert.equal(renderedLimitProblems(table((t) => t.replace('>256 GiB<', '>100 GiB<')), limits).length, 1);
  assert.equal(renderedLimitProblems(table((t) => t.replace(/<td[^>]*data-limit="vcpu:pro"[^>]*>8<\/td>/, '')), limits).length, 1);
  assert.throws(() => planLimits({ plans: {} }, platform));
});

test('built files must state the first top-up the rate card serves', () => {
  const said = (amount) => `<td>None. A new account starts with no credit, so its first sandbox create is refused until you add prepaid credit, from ${amount}</td>`;
  const files = (amount) => [['compare/e2b/index.html', said(amount)], ['llms.txt', `${said(amount)}.`], ['guides/x.md', 'no credit question here']];
  assert.deepEqual(firstTopupProblems(files('$5'), 5), []);
  assert.equal(firstTopupProblems(files('$1'), 5).length, 4);
  assert.equal(firstTopupProblems([['compare.md', 'no amount'], ['guides/y.md', 'A new account starts with no credit.']], 5).length, 2);
});
