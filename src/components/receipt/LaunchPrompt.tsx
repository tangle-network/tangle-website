import { useEffect, useRef, useState } from 'react';
import { ChatComposer, ComposerControls, ComposerAgentTiles } from '@tangle-network/ui/chat';
import { Button } from '@tangle-network/ui/primitives';
import { ArrowUpRight, TerminalSquare, X } from 'lucide-react';
import type { Harness } from '../../data/harnesses';
import { CopySource } from '../code/SourcePane';
import '../code/code.css';

const quote = (text: string) => "'" + text.replaceAll("'", "'\\''") + "'";

export default function LaunchPrompt({ agents, example }: { agents: Harness[]; example: string }) {
  const [ready, setReady] = useState(false);
  const [prompt, setPrompt] = useState('');
  // Safari accepts typing into server-rendered fields before React owns them.
  // Enable editing only after the controlled field can retain the draft.
  useEffect(() => setReady(true), []);
  const [id, choose] = useState('codex');
  const dialog = useRef<HTMLDialogElement>(null);
  const agent = agents.find(item => item.id === id) ?? agents[0];
  const options = agents.map(h => ({ value: h.id, label: h.name,
    icon: <img src={h.logo} alt="" width="24" height="24" /> }));
  const command = 'tangle agent prompt --interactive --harness ' + agent.id + ' -- ' + quote(prompt.trim());
  const open = () => {
    if (!prompt.trim()) setPrompt(example);
    dialog.current?.showModal();
  };
  return <div className="launch-prompt">
    <fieldset disabled={!ready} aria-busy={!ready} aria-label="Prepare a sandbox command">
      <ChatComposer value={prompt} onValueChange={setPrompt} onSend={open} canSend={ready}
        placeholder="What should your agent work on?"
        inputProps={{ 'aria-label': 'Your task', rows: 2, maxLength: 8000 }}
        controls={<ComposerControls
          modelLabel="" modelPicker={null}
          settingsSummary={<span className="launch-agent"><img src={agent.logo} width="20" height="20" alt="" />
            <span className="sr-only">Coding agent for your task: </span>{agent.name}</span>}
          agentPicker={<ComposerAgentTiles agents={options} value={agent.id} onChange={choose} />}
        />}
        actions={<Button variant={prompt.trim() ? 'default' : 'secondary'} size="lg" type="button" onClick={open}>
          {prompt.trim() ? 'Get command' : 'Try parser task'} <ArrowUpRight aria-hidden size={16} />
        </Button>} />
    </fieldset>
    <dialog className="launch-command" ref={dialog} aria-labelledby="launch-title">
      <div><TerminalSquare size={20}/><h2 id="launch-title">Run {agent.name} on Tangle</h2>
        <Button variant="ghost" size="icon" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={19}/></Button></div>
      <p>In a sandbox with {agent.name} signed in, run this command from the Tangle CLI. It opens the agent’s terminal and prints its browser link.</p>
      <div className="code-command code-ink" data-code-scheme="dark" tabIndex={0}>
        <code className="code-command-text">{command}</code>
      </div>
      <footer><a href={agent.launchHref ?? '/cli/'}>Set up {agent.name} ↗</a><CopySource label="CLI command" text={command} /></footer>
    </dialog>
  </div>;
}
