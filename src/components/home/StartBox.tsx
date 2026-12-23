import { useState } from 'react';
import { ChatComposer, ComposerAgentTiles } from '@tangle-network/ui/chat';
import '@tangle-network/ui/styles/presentation.css';
import type { Agent } from './SandboxOptions';
import './start-box.css';

/** The product's own message box. It opens New sandbox with the agent chosen and the words waiting (Sandbox reads `harness` and `prompt`). */
export default function StartBox({ agents }: { agents: Agent[] }) {
  const [words, setWords] = useState('');
  const [agent, setAgent] = useState(agents[0].id);
  const start = () => {
    const to = `/dashboard/new?${new URLSearchParams({ harness: agent, ...(words.trim() && { prompt: words.trim() }) })}`;
    location.href = `https://sandbox.tangle.tools/login?${new URLSearchParams({ mode: 'signup', returnTo: to, utm_source: 'tangle-website' })}`;
  };
  return (
    <div className="start-box">
      <label htmlFor="start-words">What should it do first?</label>
      <ChatComposer value={words} onValueChange={setWords} onSend={start} canSend motion="still"
        placeholder="Clone my repository, find the slowest test and make it twice as fast."
        inputProps={{ id: 'start-words', 'aria-label': undefined, maxLength: 1500 }}
        controls={<ComposerAgentTiles value={agent} onChange={setAgent} agents={agents.map(({ id, name, logo }) => ({ value: id, label: name, icon: <img src={logo} width="28" height="28" alt="" /> }))} />} />
    </div>
  );
}
