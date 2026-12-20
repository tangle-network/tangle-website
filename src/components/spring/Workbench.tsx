import { useEffect, useState } from 'react';
import type { SandboxArtifactPane } from '@tangle-network/sandbox-ui/workbench';

type Props = { active: string; baselineContent: string; files: Record<string, string> };

export default function Workbench({ active, baselineContent, files }: Props) {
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
  return <div className="sp-files" id="sandbox">
    <div className="sp-workbench" data-theme="website">
      {Pane ? <Pane key={active} defaultView={changed ? 'diff' : 'code'} showTree={false}
        artifact={{ id: active, filename: 'parse.js', path: 'bench/parse.js', language: 'javascript',
          baselineContent: changed ? baselineContent : undefined, content }} />
      : <p role="status">{failed ? 'Reopen this page to load the file.' : 'Opening bench/parse.js…'}</p>}
    </div>
  </div>;
}
