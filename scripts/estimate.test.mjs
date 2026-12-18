import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, rivalLine } from '../src/components/pricing/estimate.mjs';

// 2 vCPU, 4 GB memory and 2 GB of disk on shared cores, and the rival's price for the same machine, as dollars an hour.
const shape = { shared: 0.050567, dedicated: 0.1, rival: 0.1656 };
const single = { name: 'Pay as you go', fee: 0, atOnce: 100 };
const many = { name: 'Pro', fee: 29.99, atOnce: null };
const sentence = (result) => { const [before, after] = rivalLine(result); return `${before}E2B${after}`; };

test('a cap that stops usage compares the uncapped month with the rival', () => {
  // 10 agents x 4 h x 30 days = 1,200 machine-hours.
  const result = estimate({ agents: 10, hours: 4, shape, cores: 'shared', cap: 30, single, many });
  assert.equal(result.stopped, true);
  assert.equal(result.expected, 30);
  assert.equal(result.worst, 30);
  assert.equal(result.full.toFixed(2), '60.68');
  assert.equal(result.rival.toFixed(2), '198.72');
  assert.equal(sentence(result), 'Uncapped, this month costs $60.68 here. E2B CPU and memory cost $199 for the same hours, before plan fees, add-ons or credits.');
});

test('without a stop the line is the rival price alone', () => {
  const free = estimate({ agents: 10, hours: 4, shape, cores: 'shared', cap: null, single, many });
  assert.equal(free.stopped, false);
  assert.equal(sentence(free), 'E2B CPU and memory cost $199 for the same hours, before plan fees, add-ons or credits.');
  const roomy = estimate({ agents: 10, hours: 4, shape, cores: 'shared', cap: 200, single, many });
  assert.equal(roomy.stopped, false);
  assert.equal(roomy.expected, roomy.full);
  assert.equal(sentence(roomy), sentence(free));
});

test('the uncapped month is never below the plan fee', () => {
  const small = estimate({ agents: 2, hours: 1, shape, cores: 'shared', cap: 5, single: { ...single, atOnce: 1 }, many });
  assert.equal(small.full, many.fee);
});

test('the monthly fee first applies above the Pay as you go limit, even with a smaller usage cap', () => {
  for (const cap of [1, null]) {
    const quote = (agents) => estimate({ agents, hours: 1, shape, cores: 'shared', cap, single, many });
    assert.equal(quote(100).plan, single);
    assert.equal(quote(101).plan, many);
    assert.equal(quote(100).expected, cap ?? quote(100).full);
    assert.equal(quote(101).expected, cap === null ? quote(101).full : many.fee);
  }
});
