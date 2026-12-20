import { ProgramEditor } from '@tangle-network/ui/story';
import typescript from '../../../scripts/harness-benchmark/climb/run.mts?raw';
import python from '../../../scripts/harness-benchmark/climb/run.py?raw';

function runner(filename: string, source: string, loop: string) {
  const focusLine = source.split('\n').findIndex(line => line.includes(loop)) + 1;
  if (!focusLine) throw new Error('Missing sandbox loop in ' + filename);
  return { filename, source, focusLine };
}

const programs = {
  typescript: runner('run.mts', typescript, 'await stageClimb('),
  python: runner('run.py', python, 'run(jobs, refs, proofs,'),
};

export default function ClimbProgram() {
  return <ProgramEditor programs={programs} />;
}
