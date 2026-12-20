import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, sandboxesAtOnce } from '../src/data/plans.mjs';
import { estimate, money } from '../src/components/pricing/estimate.mjs';

const [paygo, pro] = PLANS;
const limit = sandboxesAtOnce(paygo.features[0]);

test('a month costs 30 days of machine time, rounded only at the end', () => {
  const result = estimate({ agents: 10, hours: 4, hourly: 0.050567 });
  assert.equal(result.machineHours, 1200);
  assert.equal(money(result.month), '$60.68');
  assert.equal(result.plan.name, paygo.name);
  assert.equal(money(estimate({ agents: 10, hours: 0.75, hourly: 0.1 }).month), '$22.50');
});

test('the estimate keeps the full bill above the old cap, including cents', () => {
  const result = estimate({ agents: 200, hours: 24, hourly: 0.050567 });
  assert.equal(result.month, result.usage);
  assert.equal(money(result.month), '$7,281.65');
});

test('the lowest eligible plan applies its credit once, up to actual usage', () => {
  const quote = (agents, hourly) => estimate({ agents, hours: 1, hourly });
  assert.equal(quote(limit, 0.1).plan.name, paygo.name);
  const paid = quote(limit + 1, 0.1);
  assert.equal(paid.plan.name, pro.name);
  assert.equal(paid.credit, pro.creditsPerMonth / 100);
  assert.equal(paid.month, paid.usage + (pro.monthlyPriceCents - pro.creditsPerMonth) / 100);
  const small = quote(limit + 1, 0.001);
  assert.equal(small.credit, small.usage);
  assert.equal(money(small.month), money(pro.monthlyPriceCents / 100));
});
