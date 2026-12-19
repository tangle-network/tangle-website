import { RunOutcomes } from '@tangle-network/ui/story';
import { evolveRun, specRun } from '../../data/benchmark';

// What each agent in a benchmark did: the files it changed, its tests before and after, the commands it ran and its last
// message in its own words. A row with a patch opens to show the diff.
const BENCHMARKS = { spec: specRun, evolve: evolveRun };

export default function Outcomes({ benchmark }: { benchmark: keyof typeof BENCHMARKS }) {
  return <RunOutcomes rows={BENCHMARKS[benchmark].outcomes} />;
}
