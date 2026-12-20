import { memo } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@tangle-network/ui/primitives';
import { FileCode, FileDiff } from 'lucide-react';
import type { AgentRun } from '@tangle-network/ui/story';
import Workbench from './Workbench';

type Props = { run: AgentRun; baselineContent: string; files: Record<string, string> };

export default memo(function ArtifactDialog({ run, baselineContent, files }: Props) {
  const changed = files[run.id] !== baselineContent;
  return <div className="run-outcome">
    <strong>{run.result}</strong>
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary" size="md">
          {changed ? <><FileDiff />Review patch</> : <><FileCode />View original</>}
        </Button>
      </DialogTrigger>
      <DialogContent className="artifact-reader light" data-theme="light">
        <DialogHeader>
          <DialogTitle>{run.agent.name} · bench/parse.js</DialogTitle>
          <DialogDescription>
            {changed ? 'Compare the patch with the original parser.' : 'This sandbox stopped without changing the parser.'}
          </DialogDescription>
        </DialogHeader>
        <Workbench active={run.id} baselineContent={baselineContent} files={files} />
      </DialogContent>
    </Dialog>
  </div>;
});
