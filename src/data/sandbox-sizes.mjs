// tangle sandbox shapes (GET https://sandbox.tangle.tools/v1/shapes), 2026-12-20.
// Presets set the initial disk. It remains independent of vCPU and memory.
export const shapes = [
  { name: 'Nano', cpu: 1, memory: 2, diskGB: 10 },
  { name: 'Small', cpu: 2, memory: 4, diskGB: 20 },
  { name: 'Medium', cpu: 4, memory: 8, diskGB: 50 },
  { name: 'Large', cpu: 8, memory: 16, diskGB: 100 },
];

/** Disk that one account's running sandboxes may hold between them on pay as you go. */
export const RUNNING_DISK_GB = 1000;

// Workloads from the pricing brief. A small sandbox with more working space.
// The smaller example buys as many full workdays as fit in this budget.
export const HOURS_PER_DAY = 24;
export const workload = {
  budget: 1000, workday: 8, sandboxes: 200, hours: HOURS_PER_DAY, days: 30,
  machine: { ...shapes[1], diskGB: 50, volumeGB: 0 },
};

// https://docs.tangle.tools/sandbox/volumes
// https://github.com/tangle-network/agent-container/blob/develop/products/sandbox/api/src/cf/d1-sandbox-volumes.ts
// Each account has one storage allowance. The API caps bytes, while the
// estimator takes whole decimal GB to match the rate card.
export const volumes = { count: 5, sizeGiB: 10 };
/** @param {number} bytesPerGb */
export const volumeLimit = bytesPerGb => Math.floor(volumes.count * volumes.sizeGiB * 2 ** 30 / bytesPerGb);

// Calculator range, not an account quota. Per-sandbox maxima come from /v1/pricing/limits.
// Dedicated CPU reserves both hardware threads, so only pairs are available.
// https://github.com/tangle-network/agent-container/blob/develop/products/sandbox/sdk/src/types/lifecycle.ts
export const range = {
  sandboxes: { min: 1, max: 10000, step: 1 },
  hours: { min: 0.25, max: HOURS_PER_DAY, step: 0.25 },
  cpu: { min: 1, step: 1 }, dedicatedStep: 2,
  memory: { min: 1, step: 1 },
  diskGB: { min: 1, step: 1 },
  volumeGB: { min: 0, step: 1 },
};
