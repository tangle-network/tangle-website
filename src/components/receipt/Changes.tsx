import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { onApproach } from './on-approach';

const ChangesPane = lazy(() => import('@tangle-network/sandbox-ui/workbench')
  .then(module => ({ default: module.ChangesPane })));

type File = {
  path: string;
  additions: number;
  deletions: number;
  baseline: string;
  current: string;
};

export default function Changes({ branch, file }: { branch: string; file: File }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  // Let the diff load and highlight while the reader watches the parser above it.
  useEffect(() => onApproach(host.current!, () => setReady(true), 1400), []);
  return (
    <div ref={host} className="job-change">
      {ready && <Suspense>
        <ChangesPane branch={branch} files={[{ ...file, status: 'modified' }]} selectedPath={file.path} />
      </Suspense>}
    </div>
  );
}
