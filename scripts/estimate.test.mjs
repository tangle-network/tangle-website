import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shapes, volumeLimit, workload } from '../src/data/sandbox-sizes.mjs';
import { PLANS, sandboxesAtOnce } from '../src/data/plans.mjs';
import { DAYS, estimate, examples, money, receipt } from '../src/components/pricing/estimate.mjs';
import { comparisonPrices, computeCost, diskCrossover, machines } from '../src/data/compute-prices.mjs';

const [paygo, pro, team] = PLANS;
const limit = sandboxesAtOnce(paygo.features[0]);

// https://sandbox.tangle.tools/v1/pricing/sandboxes, general pool, with disk at $0.08 per GiB for a 730-hour month.
const rates = {
  cpuCoreHourUsd: 0.010445613415710504, dedicatedCpuCoreHourUsd: 0.0313,
  memoryGBHourUsd: 0.007050789055604591, diskGBHourUsd: 0.08 / 730, minChargeHourUsd: 0.04,
  volumeStorage: { usdPerGbMonth: 0.05, bytesPerGb: 1e9, hoursPerMonth: 730 },
};

test('the estimate opens on one small sandbox for a few hours a day, next to the same one always on', () => {
  const months = examples(rates);
  assert.deepEqual(months.map(({ sandboxes, hours, plan }) => [sandboxes, hours, plan.name]), [[1, 4, paygo.name], [1, 24, paygo.name]]);
  assert.deepEqual(months.map(({ month }) => money(month)), ['$6.55', '$39.29']);
});

test('200 small sandboxes around the clock cost less than the same machines elsewhere', () => {
  const bill = receipt(rates, workload.machine, false, 200, 24);
  assert.equal(bill.machineHours, 144000);
  assert.equal(money(bill.day), '$222.66');
  // Team takes 15% off compute before the minimum: 200 × 24 × 30 × $0.0546 × 0.85.
  assert.equal(money(bill.month), '$6,679.84');
  const [ours, ec2, north, e2b, daytona] = comparisonPrices(bill);
  assert.equal(money(ours.total), money(bill.month));
  assert.equal(money(ec2.compute), '$14,780.16');
  assert.equal(money(ec2.total), '$15,569.20');
  assert.ok(ours.total < north.total);
  assert.equal(money(e2b.total), '$23,846.40');
  assert.equal(money(daytona.disk), money(45 * 0.000108 * 144000));
  assert.equal(bill.plan.fee, bill.credit);
  // Disk costs what EC2's gp3 costs, so no disk size makes EC2 the lower bill.
  assert.equal(diskCrossover(bill, ec2), null);
  for (const diskGB of [2, 20, 85, 86, 100]) {
    const adjusted = receipt(rates, { ...bill.machine, diskGB }, false, 200, 24);
    const [here, aws, , other, , , vercel] = comparisonPrices(adjusted);
    assert.ok(here.total < aws.total);
    assert.equal(other.total == null, diskGB > 50);
    assert.equal(vercel.reason, diskGB > 64 ? 'Disk too large' : null);
    if (diskGB === 2) assert.equal(money(adjusted.month), '$7,101.15');
    if (diskGB === 100) assert.equal(money(aws.total), '$16,358.24');
  }
});

test('a half cent rounds up after multiplying the list rate by all machine hours', () => {
  const machine = machines.find(m => m.cpu === 1);
  assert.equal(money(computeCost(machine.ec2, 12.5 * 30)), '$19.25');
  const e2b = machine.sandboxes.find(row => row.name === 'E2B');
  assert.equal(money(computeCost(e2b, 18.75 * 30)), '$46.58');
});

test('the receipt adds up at the hourly floor, partial hours and thousands of sandboxes', () => {
  for (const shape of shapes) {
    const machine = { ...shape, volumeGB: 50 };
    for (const dedicated of [false, true]) {
      if (dedicated && machine.cpu === 1) {
        assert.throws(() => receipt(rates, machine, dedicated, 1, 1), /pairs/);
        continue;
      }
      for (const [sandboxes, hours] of [[1, 0.25], [101, 0.25], [200, 24], [7423, 8.75], [10000, 24]]) {
        const bill = receipt(rates, machine, dedicated, sandboxes, hours);
        assert.equal(money(bill.lines.reduce((sum, line) => sum + line.day, 0)), money(bill.usage / DAYS));
        assert.equal(money(bill.lines.reduce((sum, line) => sum + line.month, 0)), money(bill.usage));
        const rows = comparisonPrices(bill);
        assert.equal(rows.length, 7);
        assert.ok(rows.every(row => row.logo));
        assert.equal(money(rows[0].total), money(bill.usage));
        const stored = machine.volumeGB * 0.05 * 720 / 730;
        assert.equal(money(rows[0].volume), money(stored));
        for (const row of rows.filter(row => row.total !== null)) {
          assert.equal(money(row.compute + row.disk + row.volume), money(row.total), row.name);
        }
        assert.equal(rows[2].disk, 0);
        assert.equal(rows[3].total, null);
        assert.equal(rows[4].volume, 0);
      }
    }
  }
  const nano = receipt(rates, { ...shapes[0], volumeGB: 0 }, false, 1, 1);
  assert.equal(nano.hourly, rates.minChargeHourUsd);
  assert.ok(nano.lines.find(line => line.id === 'minimum').month > 0);
  // Team's 15% comes off before the hourly minimum, so a Nano still pays the minimum.
  const nanos = receipt(rates, { ...shapes[0], volumeGB: 0 }, false, 200, 24);
  assert.equal(nanos.plan.name, team.name);
  assert.equal(nanos.hourly, rates.minChargeHourUsd);
  const custom = receipt(rates, { cpu: 3, memory: 7, diskGB: 100, volumeGB: 0 }, false, 200, 24);
  const rows = comparisonPrices(custom);
  assert.equal(rows[1].total, null);
  assert.equal(rows[6].total, null);
  assert.equal(money(rows[4].compute), money((3 * 0.0504 + 7 * 0.0162) * 144000));
});

test('detached volumes are billed once per account while disks are per sandbox', () => {
  const max = volumeLimit(rates.volumeStorage.bytesPerGb);
  assert.equal(max, Math.floor(5 * 10 * 2 ** 30 / 1e9));
  assert.throws(() => receipt(rates, { ...workload.machine, volumeGB: max + 1 }, false, 1, 1), /allowance/);
  for (const count of [1, 200]) {
    const base = receipt(rates, workload.machine, false, count, 4);
    const stored = receipt(rates, { ...workload.machine, volumeGB: 50 }, false, count, 4);
    assert.equal(money(stored.month - base.month), '$2.47');
    const [here, ec2, , e2b, daytona, , vercel] = comparisonPrices(stored);
    assert.equal(money(here.volume), '$2.47');
    assert.equal(money(vercel.volume), money(here.volume));
    const volume = Math.ceil(50e9 / 2 ** 30) * 0.08 * 720 / 730;
    const disk = base.machine.diskGB * 0.08 * count * 720 / 730;
    assert.equal(money(ec2.volume), money(volume));
    // A line may absorb rounding from the subtotal. Compare the full
    // price to the unrounded EC2 CPU, disk and volume rates.
    assert.equal(money(ec2.total), money(0.10264 * stored.machineHours + disk + volume));
    assert.equal(money(ec2.compute + ec2.disk + ec2.volume), money(ec2.total));
    const daytonaDisk = (base.machine.diskGB - 5) * 0.000108 * count * 720;
    assert.equal(money(daytona.total), money((2 * 0.0504 + 4 * 0.0162) * stored.machineHours + daytonaDisk));
    assert.equal(money(here.total), money(stored.month));
    assert.equal(e2b.volume, null);
  }
});

test('a month costs 30 days of machine time, rounded only at the end', () => {
  const result = estimate({ sandboxes: 10, hours: 4, hourly: 0.050567 });
  assert.equal(result.machineHours, 1200);
  assert.equal(money(result.month), '$60.68');
  assert.equal(result.plan.name, paygo.name);
  assert.equal(money(estimate({ sandboxes: 10, hours: 0.75, hourly: 0.1 }).month), '$22.50');
});

test('the estimate keeps the full bill above the old cap, including cents', () => {
  const result = estimate({ sandboxes: 200, hours: 24, hourly: 0.050567 });
  assert.equal(result.month, result.usage);
  assert.equal(money(result.month), '$7,281.65');
});

test('the lowest eligible plan applies its credit once, up to actual usage', () => {
  const quote = (sandboxes, hourly) => estimate({ sandboxes, hours: 1, hourly });
  assert.equal(quote(limit, 0.1).plan.name, paygo.name);
  const paid = quote(limit + 1, 0.1);
  assert.equal(paid.plan.name, pro.name);
  assert.equal(paid.credit, pro.creditsPerMonth / 100);
  assert.equal(paid.month, paid.usage + (pro.monthlyPriceCents - pro.creditsPerMonth) / 100);
  const small = quote(limit + 1, 0.001);
  assert.equal(small.credit, small.usage);
  const planAt = (sandboxes, diskGB) => receipt(rates, { ...workload.machine, diskGB }, false, sandboxes, 1).plan.name;
  assert.deepEqual([planAt(20, 50), planAt(21, 50), planAt(100, 10), planAt(500, 2)], [paygo.name, team.name, paygo.name, pro.name]);
  assert.equal(money(small.month), money(pro.monthlyPriceCents / 100));
});
