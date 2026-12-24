// Which step of a test run failed. `pass` covers the whole run, so a chart that draws one step reads the step's own result
// here and gives the whole-run count once. The feed keeps each failed run's failed checks and its error, which names a
// step that threw ("snapshot_fork failed: ..."); it does not keep the harness's per-step entries.
//
// first: the measure starts with the run and this field is recorded only when it finishes, so no time means it failed
// (agent-container tests/harness/src/record.ts reads the successful `create_sandbox` entry). `any` covers a journey's
// other fields: the stages inside a create.
// checks: the names a failure of this step carries. A stop is two of them, the stop and the settled state after it. So is
// a fork: the fork, and the files it should hold.
// after: the steps before this one. The run ends at the step that threw, so a failure there never reached this one.
// totalWith: a run that returns its measurements files `total_ms` as this field plus the fork. A fork that throws returns
// none, and record.ts then fills `provision_ms` with the time to create the sandbox it was copying and `total_ms` with
// the whole run. So a failed run's fork time counts only when the fork did not fail and the three add up.
// timesFailures: the harness files a time here even when the step fails: how long the failure took. A create by size does
// (its `create_ms` is there only when the create finished), and so does a first call that got no good answer
// (tests/harness/scenarios/compute.ts and first-call.ts). That time is not the step's, so it counts nowhere.
const fork = (kind) => ({
  [`${kind}_create_ms`]: { checks: [`${kind}_create`], after: ['create_sandbox'] },
  provision_ms: { checks: [`${kind}_fork`, 'snapshot_contents_preserved'], after: ['create_sandbox', `${kind}_create`], totalWith: `${kind}_create_ms` },
});
const sized = { operation_ms: { first: 'create_ms', timesFailures: true } };
const STEPS = {
  sandbox_create: { any: { first: 'provision_ms' } },
  sandbox_run_stream: { create_to_first_text_ms: { first: 'create_to_first_text_ms' } },
  snapshot_fork: fork('snapshot'),
  checkpoint_fork: fork('checkpoint'),
  first_call: { first_call_ms: { checks: ['first_call_authenticated'], timesFailures: true } },
  ...Object.fromEntries(['nano', 'small', 'medium', 'large'].map((size) => [`compute.size.${size}`, sized])),
  lifecycle_waterfall: {
    create_ms: { first: 'create_ms' },
    snapshot_create_ms: { checks: ['snapshot_created'] },
    stop_ms: { checks: ['stop_completed', 'stop_settled_before_resume'] },
    resume_ms: { checks: ['resume_completed'] },
    restore_ms: { checks: ['restore_completed'] },
    branch_ms: { checks: ['branch_completed'] },
    delete_child_ms: { checks: ['child_deleted'] },
    snapshot_delete_ms: { checks: ['snapshot_delete_acknowledged', 'snapshot_deleted'] },
    delete_ms: { checks: ['sandbox_deleted'] },
  },
};

const failedChecks = (r) => (r.assertions ?? []).filter((a) => a.status === 'fail' && !a.soft);

/** 'passed', 'here', 'unnamed' (the record does not say which step), 'before' (never reached this step) or 'after'. */
export function stepResult(r, field) {
  if (r.pass) return 'passed';
  const step = STEPS[r.journey]?.[field] ?? STEPS[r.journey]?.any;
  if (step?.first) return r[step.first] > 0 ? 'after' : 'here';
  const threw = /^(\w+) failed:/.exec(r.error ?? '')?.[1];
  const names = [...failedChecks(r).map((a) => a.name), ...(threw ? [threw] : [])];
  if (!step || !names.length) return 'unnamed';
  if (names.some((name) => step.checks.includes(name))) return 'here';
  return r[field] > 0 && !step.after?.includes(threw) ? 'after' : 'before';
}

/** A step's time, or null when the record's field does not hold one. Every published time is read through here. */
export function timeOf(r, field) {
  const { totalWith, timesFailures } = STEPS[r.journey]?.[field] ?? {};
  if (r.pass || !(totalWith || timesFailures)) return r[field];
  if (timesFailures) return failedHere(r, field) ? null : r[field];
  if (stepResult(r, field) === 'here') return null;
  const parts = [r.total_ms, r[totalWith], r[field]];
  return parts.every((ms) => ms > 0) && Math.abs(parts[0] - parts[1] - parts[2]) < 1 ? r[field] : null;
}

/** A step's own failures. One whose record names no step counts here, so no failure drops out of the page. */
export const failedHere = (r, field) => ['here', 'unnamed'].includes(stepResult(r, field));

/** After a stop the sandbox read "failed" instead of stopped. */
export const stopFault = (r) => failedChecks(r).some((a) => a.name === 'stop_settled_before_resume' && /\breads failed\b/.test(a.actual));
