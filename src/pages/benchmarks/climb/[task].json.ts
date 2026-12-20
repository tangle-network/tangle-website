import { recordedClimbTurns } from '../../../data/climb-recordings';
import benchmark from '../../../data/harness-benchmark.json';

// Only fetch the prompts and decisions when a reader opens a task. Omit
// pilots, service diagnostics, setup metadata and any private watch URLs.
function climbTaskPaths() {
  return benchmark.climb.tasks.map(({ id }) => {
    const turns = benchmark.climb.trajectories.filter(row => row.task === id).map(({ sandbox, scores }) => {
      return [sandbox, recordedClimbTurns(sandbox, scores)];
    });
    return { params: { task: id }, props: { turns: Object.fromEntries(turns) } };
  });
}

export function GET({ props }: { props: { turns: unknown } }) {
  return Response.json(props.turns);
}

export { climbTaskPaths as getStaticPaths };
