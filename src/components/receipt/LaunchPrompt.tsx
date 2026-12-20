import { useRef, useState } from 'react';
import { ChatComposer } from '@tangle-network/ui/chat';
import { ArrowUpRight, ChevronDown, TerminalSquare, X } from 'lucide-react';
import type { Harness } from '../../data/harnesses';
import { CopySource } from '../code/SourcePane';
import '../code/code.css';

const quote = (text: string) => "'" + text.replaceAll("'", "'\\''") + "'";

export default function LaunchPrompt({ agents }: { agents: Harness[] }) {
  const [prompt, setPrompt] = useState('');
  const [id, choose] = useState('codex');
  const dialog = useRef<HTMLDialogElement>(null);
  const agent = agents.find(item => item.id === id) ?? agents[0];
  const command = 'tangle agent prompt --interactive --harness ' + agent.id + ' -- ' + quote(prompt.trim());
  const open = () => { if (prompt.trim()) dialog.current?.showModal(); };
  return <div className="launch-prompt">
    <ChatComposer value={prompt} onValueChange={setPrompt} onSend={open}
      placeholder="What should your agent work on?"
      inputProps={{ 'aria-label': 'Your task', rows: 2, maxLength: 8000 }}
      controls={<label className="launch-agent">
        <img src={agent.logo} width="20" height="20" alt="" /><span>{agent.name}</span>
        <ChevronDown aria-hidden size={16} />
        <select aria-label="Coding agent for your task" value={agent.id} onChange={e => choose(e.target.value)}>
          {agents.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
      </label>}
      actions={<button className="launch-send" type="button" onClick={open} disabled={!prompt.trim()}>
        Get command <ArrowUpRight aria-hidden size={16} />
      </button>} />
    <dialog className="launch-command" ref={dialog} aria-labelledby="launch-title">
      <div><TerminalSquare size={20}/><h2 id="launch-title">Run {agent.name} on Tangle</h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={19}/></button></div>
      <p>In a sandbox with {agent.name} signed in, run this command from the Tangle CLI. It opens the agent’s terminal and prints its browser link.</p>
      <div className="code-command code-ink" data-code-scheme="dark" tabIndex={0}>
        <code className="code-command-text">{command}</code>
      </div>
      <footer><a href={agent.launchHref ?? '/cli/'}>Set up {agent.name} ↗</a><CopySource label="CLI command" text={command} /></footer>
    </dialog>
  </div>;
}
