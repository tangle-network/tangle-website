// A recorded call failed when it threw, or any result nested in it reports { success: false } or { status: "failed" }:
// fleet.runAll returns a list of per-agent runs, and one failed agent sits inside that list.
const bad = (value, depth = 0) => {
  if (!value || typeof value !== 'object' || depth > 6) return false;
  if (Array.isArray(value)) return value.some((item) => bad(item, depth + 1));
  if (value.success === false || value.status === 'failed') return true;
  return Object.values(value).some((item) => bad(item, depth + 1));
};
export const runFailed = (event) => event.kind === 'call' && (event.error !== undefined || bad(event.result));
