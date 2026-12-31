// The sizes a customer picks by name: https://github.com/tangle-network/agent-container/blob/0b98808ec21c5db8d8e0871849d3d0c5af4154f3/packages/runtime-contracts/src/sandbox-shape.ts#L38-L43
// GET https://sandbox.tangle.tools/v1/shapes serves them, and the dashboard and the SDK's `size` send them. Read 2026-12-31.
// A create that names no disk gets 2 GiB: https://docs.tangle.tools/sandbox/limits
// Presets set the initial disk. It remains independent of vCPU and memory.
export const shapes = [
  { name: 'Nano', cpu: 1, memory: 2, diskGB: 10 },
  { name: 'Small', cpu: 2, memory: 4, diskGB: 20 },
  { name: 'Medium', cpu: 4, memory: 8, diskGB: 50 },
  { name: 'Large', cpu: 8, memory: 16, diskGB: 100 },
];

// What the estimator opens on: one Small sandbox, a few hours a day.
export const HOURS_PER_DAY = 24;
export const workload = {
  sandboxes: 1, hours: 4, days: 30,
  machine: { ...shapes[1], volumeGB: 0 },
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
