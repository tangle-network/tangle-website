// A recorded call failed when it threw, or any result nested in it reports a failed
// fleet agent (status: "failed") or a turn-shaped { success: false } without a
// non-failure status. A cancelled agent keeps status: "cancelled" even when its
// nested turn says failed; that is not a failed task for check:runs.
const bad = (value, depth = 0) => {
  if (!value || typeof value !== 'object' || depth > 6) return false;
  if (Array.isArray(value)) return value.some((item) => bad(item, depth + 1));
  if (typeof value.agentId === 'string' || typeof value.harness === 'string') {
    if (value.status === 'failed') return true;
    if (value.status === 'cancelled' || value.status === 'completed') return false;
  }
  if (value.status === 'failed') return true;
  if (value.success === false && value.status !== 'cancelled' && value.status !== 'completed') return true;
  return Object.values(value).some((item) => bad(item, depth + 1));
};
export const runFailed = (event) => event.kind === 'call' && (event.error !== undefined || bad(event.result));
