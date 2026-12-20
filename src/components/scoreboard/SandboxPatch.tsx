import { lazy, Suspense, useEffect, useState } from 'react';
import original from '../../data/parse-before.js.txt?raw';
import patch from '../../data/claude-code-evolve.patch?raw';

// Load the web app workbench only when someone reaches this run.
const ArtifactPane = lazy(() => import('@tangle-network/sandbox-ui/workbench').then(module => ({
  default: module.SandboxArtifactPane,
})));

// sandbox-demo/bench/parse.js (Git blob 6447c63) and the single recorded hunk.
const hunk = patch.trimEnd().split('\n').slice(5);
const fragment = (omit: string) => hunk.filter(s => !s.startsWith(omit)).map(s => s.slice(1)).join('\n');
const before = fragment('+');
if (!original.includes(before)) throw new Error('The recorded patch no longer matches bench/parse.js');
const artifact = {
  id: 'parser', path: 'bench/parse.js', filename: 'parse.js', language: 'javascript',
  baselineContent: original, content: original.replace(before, () => fragment('-')),
};

export default function SandboxPatch() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const fallback = <pre>{patch}</pre>;
  if (!mounted) return fallback;
  return <Suspense fallback={fallback}>
    <ArtifactPane artifact={artifact} defaultView="diff" showTree={false} />
  </Suspense>;
}
