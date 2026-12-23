// Which step of a test run failed. `pass` covers the whole run, so a chart that draws one step reads the step's own result
// here and gives the whole-run count once. The feed keeps each failed run's failed checks and its error, which names a
// step that threw ("snapshot_fork failed: ..."); it does not keep the harness's per-step entries.
//
// first: the measure starts with the run and this field is recorded only when it finishes, so no time means it failed
// (agent-container tests/harness/src/record.ts reads the successful `create_sandbox` entry). `any` covers a journey's
// other fields: the stages inside a create.
// checks: the names a failure of this step carries. A stop is two of them, the stop and the settled state after it.
// after: the steps before this one. The run ends at the step that threw, so a failure there never reached this one. A
// failed fork's row still carries a time, from the sandbox it was copying, so a time alone does not prove the fork.
const fork = (kind) => ({
  [`${kind}_create_ms`]: { checks: [`${kind}_create`], after: ['create_sandbox'] },
  provision_ms: { checks: [`${kind}_fork`], after: ['create_sandbox', `${kind}_create`] },
});
const STEPS = {
  sandbox_create: { any: { first: 'provision_ms' } },
  sandbox_run_stream: { create_to_first_text_ms: { first: 'create_to_first_text_ms' } },
  snapshot_fork: fork('snapshot'),
  checkpoint_fork: fork('checkpoint'),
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

/** A step's own failures. One whose record names no step counts here, so no failure drops out of the page. */
export const failedHere = (r, field) => ['here', 'unnamed'].includes(stepResult(r, field));

/** After a stop the sandbox read "failed" instead of stopped. */
export const stopFault = (r) => failedChecks(r).some((a) => a.name === 'stop_settled_before_resume' && /\breads failed\b/.test(a.actual));
