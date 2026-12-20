import { Button } from '@tangle-network/ui/primitives';
import { lazy, Suspense } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';

const CodeBlock = lazy(() => import('@tangle-network/ui/markdown').then(module => ({default: module.CodeBlock})));

export type LaunchAgent = { id: string; name: string; model: string };
export type LaunchMachine = { cpu: number; memory: number; diskGB: number };
type Props = { task: string; agents: LaunchAgent[]; machine: LaunchMachine };

const shellQuote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";

function launchScript({task, agents, machine}: Props) {
  const required: string[] = [];
  if (agents.some(agent => agent.id === 'codex')) {
    required.push(': "${CODEX_SECRET:?Set CODEX_SECRET to your stored ChatGPT login secret}"');
  }
  if (agents.some(agent => agent.id !== 'codex')) {
    required.push(': "${ROUTER_FREE_SECRET:?Set ROUTER_FREE_SECRET to your stored free-route key name}"');
  }
  const launches = agents.flatMap(agent => {
    const options = agent.id === 'codex'
      ? '--cli-auth "$CODEX_SECRET"'
      : '--backend-model ' + shellQuote(agent.model) + ' --backend-base-url https://router.tangle.tools/v1 --backend-model-secret "$ROUTER_FREE_SECRET"';
    return ['launch --backend ' + agent.id + ' ' + options + ' &', 'pids+=($!)'];
  });

  return ['#!/usr/bin/env bash', 'set -euo pipefail', 'command -v jq >/dev/null',
    ...required, 'task=' + shellQuote(task), '',
    'launch() {',
    '  local box',
    '  box=$(tangle sandbox create --json "$@" \\',
    '    --cpu ' + machine.cpu + ' --memory ' + machine.memory * 1024 + ' --disk ' + machine.diskGB + " | jq -er '.id')",
    '  echo "Clean up with: tangle sandbox delete $box --force"',
    '  tangle agent prompt --interactive --json "$box" -- "$task" | jq -er \'.webUrl\'',
    '}', '',
    'pids=()', ...launches,
    'failed=0', 'for pid in "${pids[@]}"; do wait "$pid" || failed=1; done', 'exit "$failed"', '',
  ].join('\n');
}

function newSandbox(task: string, agent: LaunchAgent) {
  const url = new URL('/dashboard/new', 'https://sandbox.tangle.tools');
  url.search = new URLSearchParams({harness: agent.id, model: agent.model, prompt: task}).toString();
  return url.href;
}

export default function RunSetup(props: Props) {
  const script = launchScript(props);
  function download() {
    const url = URL.createObjectURL(new Blob([script], {type: 'text/plain'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'run-sandboxes.sh';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <p>Choose a machine in your Tangle account.</p>
    <div className="conductor-setup-links">
      {props.agents.map(agent => <a key={agent.id} href={newSandbox(props.task,agent)} target="_blank" rel="noopener noreferrer">
        Set up {agent.name} <ArrowUpRight size={14}/>
      </a>)}
    </div>
    <h3>Run from your terminal</h3>
    <p>Sign in to the Tangle CLI and set the secret names below. Running this script starts a billed sandbox for each selected agent and prints its terminal link and cleanup command.</p>
    <Suspense fallback={<p>Loading script…</p>}>
      <CodeBlock label="run-sandboxes.sh" language="bash" light={false} code={script}/>
    </Suspense>
    <Button variant="bare" onClick={download}><Download size={16}/> Download script</Button>
  </>;
}
