import { SandboxArtifactPane } from '@tangle-network/sandbox-ui/workbench';

export default function Workbench({ baselineContent, content }: { baselineContent: string; content: string }) {
  return <SandboxArtifactPane defaultView="diff" showTree={false}
    artifact={{ id: 'claude-evolve', filename: 'parse.js', path: 'bench/parse.js', language: 'javascript', baselineContent, content }} />;
}
