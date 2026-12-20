import { useEffect, useState } from 'react';
import type { SandboxArtifactPane } from '@tangle-network/sandbox-ui/workbench';
import type { AgentRun } from '@tangle-network/ui/story';
import RunPicker from './RunPicker';

type Props = { runs: AgentRun[]; baselineContent: string; files: Record<string, string> };

export default function Workbench({ runs, baselineContent, files }: Props) {
  const [active, select] = useState(runs[0].id);
  const [Pane, setPane] = useState<typeof SandboxArtifactPane>();
  const [failed, setFailed] = useState(false);
  // The workbench imports browser CSS and its own editor. Load it as this section approaches.
  useEffect(() => {
    import('@tangle-network/sandbox-ui/workbench')
      .then(module => setPane(() => module.SandboxArtifactPane))
      .catch(() => setFailed(true));
  }, []);
  const content = files[active];
  const changed = content !== baselineContent;
  return <div className="sp-files">
    <RunPicker runs={runs} label="Sandbox files" current={active} onChange={select} />
    <div className="sp-workbench" data-theme="website">
      {Pane ? <Pane key={active} defaultView={changed ? 'diff' : 'code'} showTree={false}
        artifact={{ id: active, filename: 'parse.js', path: 'bench/parse.js', language: 'javascript',
          baselineContent: changed ? baselineContent : undefined, content }} />
      : <p role="status">{failed ? 'Reopen this page to load the file.' : 'Opening bench/parse.js…'}</p>}
    </div>
  </div>;
}
