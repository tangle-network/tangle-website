import typescript from '../../../scripts/harness-benchmark/climb/run.mts?raw';
import python from '../../../scripts/harness-benchmark/climb/run.py?raw';
import SourcePane from '../code/SourcePane';
import type { Agent } from './climb';

export default function ClimbProgram({ agents, revision }: { agents: Agent[]; revision: string }) {
  return <SourcePane title="Run the hill climb" agents={agents} initial={agents[0]} revision={revision}
    file={(id, language) => {
      const row = id === 'codex' ? 'codex-a' : id;
      const ts = language === 'typescript';
      const path = 'scripts/harness-benchmark/climb/run.' + (ts ? 'mts' : 'py');
      const runtime = ts ? 'node --experimental-strip-types' : 'python3';
      return {
        source: ts ? typescript : python, path,
        focus: ts ? /await stageClimb\(/ : /for i, jobs in enumerate\(waves\)/,
        end: ts ? /if \(!index/ : /    print\(out\)/,
        command: runtime + ' ' + path + ' ' + row + ' traffic',
      };
    }} />;
}
