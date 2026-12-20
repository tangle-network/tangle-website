import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, sandboxesAtOnce } from '../src/data/plans.mjs';
import { estimate, money, receipt } from '../src/components/pricing/estimate.mjs';
import { comparisonPrices, computeCost, machines } from '../src/data/compute-prices.mjs';

const [paygo, pro] = PLANS;
const limit = sandboxesAtOnce(paygo.features[0]);

// https://sandbox.tangle.tools/v1/pricing/sandboxes, general pool on 2026-12-20.
const rates = {
  cpuCoreHourUsd: 0.010445613415710504, dedicatedCpuCoreHourUsd: 0.0313,
  memoryGBHourUsd: 0.007050789055604591, diskGBHourUsd: 0.0007344571932921447, minChargeHourUsd: 0.04,
};

test('200 standard machines run for 144,000 hours in 30 days, with a matching EC2 instance', () => {
  const machine = machines.find(m => m.cpu === 2 && m.memory === 4);
  const bill = receipt(rates, machine, false, 200, 24);
  assert.equal(bill.machineHours, 144000);
  assert.equal(money(bill.day), '$242.70');
  assert.equal(money(bill.month), '$7,281.11');
  const [ours, ec2] = comparisonPrices(machine, bill.hourly);
  assert.equal(money(computeCost(ours, bill.machineHours)), money(bill.month));
  assert.equal(money(computeCost(ec2, bill.machineHours)), '$14,780.16');
  assert.deepEqual(bill.lines.map(line => money(line.month)), ['$3,008.34', '$4,061.25', '$211.52']);
  assert.equal(bill.plan.fee, bill.credit);
});

test('a half cent rounds up after multiplying the list rate by all machine hours', () => {
  const machine = machines.find(m => m.cpu === 1);
  assert.equal(money(computeCost(machine.ec2, 12.5 * 30)), '$19.25');
  const e2b = machine.sandboxes.find(row => row.name === 'E2B');
  assert.equal(money(computeCost(e2b, 18.75 * 30)), '$46.58');
});

test('the receipt adds up at the hourly floor, partial hours and thousands of agents', () => {
  for (const machine of machines) {
    for (const dedicated of [false, true]) {
      for (const [agents, hours] of [[1, 0.25], [101, 0.25], [200, 24], [7423, 8.75], [10000, 24]]) {
        const bill = receipt(rates, machine, dedicated, agents, hours);
        assert.equal(money(bill.lines.reduce((sum, line) => sum + line.day, 0)), money(bill.day));
        assert.equal(money(bill.lines.reduce((sum, line) => sum + line.month, 0)), money(bill.usage));
        const [ours, ec2, ...others] = comparisonPrices(machine, bill.hourly);
        assert.equal(ec2, machine.ec2);
        assert.ok(others.length >= 2 && others.every(row => row.logo && row.hourlyUsd > ours.hourlyUsd));
      }
    }
  }
  const small = receipt(rates, machines[0], false, 1, 1);
  assert.equal(small.hourly, rates.minChargeHourUsd);
  assert.equal(small.lines.length, 4);
});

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
