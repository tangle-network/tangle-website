// A recorded call failed when it threw, or any result nested in it reports { status: "failed" }
// (fleet.runAll's per-agent runs) or a turn-shaped { success: false } without a non-failure status.
// A cancelled agent has success: false and status: "cancelled"; that is not a failed task.
const bad = (value, depth = 0) => {
  if (!value || typeof value !== 'object' || depth > 6) return false;
  if (Array.isArray(value)) return value.some((item) => bad(item, depth + 1));
  if (value.status === 'failed') return true;
  if (value.success === false && value.status !== 'cancelled' && value.status !== 'completed') return true;
  return Object.values(value).some((item) => bad(item, depth + 1));
};
export const runFailed = (event) => event.kind === 'call' && (event.error !== undefined || bad(event.result));
