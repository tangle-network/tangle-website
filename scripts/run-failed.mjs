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
// A Hub write that stops for the account owner's approval (HUB_APPROVAL_REQUIRED) is the documented outcome of an
// app's write, not a failure: the example hands the owner the approval and the record shows the refusal.
const parked = (error) => error?.error === 'HubSdkError' && error.message === 'Hub write action requires approval';
export const runFailed = (event) => event.kind === 'call' && ((event.error !== undefined && !parked(event.error)) || bad(event.result));
