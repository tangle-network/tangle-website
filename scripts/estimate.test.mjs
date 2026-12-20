import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, money } from '../src/components/pricing/estimate.mjs';

// 2 vCPU, 4 GB memory and 2 GB of disk on shared cores, and the rival's price for the same machine, as dollars an hour.
const shape = { shared: 0.050567, dedicated: 0.1, rival: 0.1656 };
const single = { name: 'Pay as you go', fee: 0, atOnce: 100 };
const many = { name: 'Pro', fee: 29.99, atOnce: null };

test('the month is every agent, every hour asked, for 30 days, at the machine rate', () => {
  // 10 agents x 4 h x 30 days = 1,200 machine-hours.
  const result = estimate({ agents: 10, hours: 4, shape, cores: 'shared', single, many });
  assert.equal(result.machineHours, 1200);
  assert.equal(money(result.month), '$60.68');
  assert.equal(money(result.rival), '$199');
  assert.equal(result.plan, single);
  assert.equal(money(estimate({ agents: 10, hours: 4, shape, cores: 'dedicated', single, many }).month), '$120');
});

test('there is no cap: a large month is printed in full', () => {
  const big = estimate({ agents: 200, hours: 24, shape, cores: 'shared', single, many });
  assert.equal(big.month, big.usage);
  assert.equal(money(big.month), '$7,282');
});

test('above the Pay as you go limit the month is on the paid plan, and never below its fee', () => {
  const quote = (agents, hours = 1) => estimate({ agents, hours, shape, cores: 'shared', single, many });
  assert.equal(quote(100).plan, single);
  assert.equal(quote(101).plan, many);
  assert.equal(quote(101).month, Math.max(many.fee, quote(101).usage));
  const small = estimate({ agents: 2, hours: 1, shape, cores: 'shared', single: { ...single, atOnce: 1 }, many });
  assert.equal(small.month, many.fee);
});
