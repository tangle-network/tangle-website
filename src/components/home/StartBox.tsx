import { useState } from 'react';
import { Check } from 'lucide-react';
import { ChatComposer, ComposerAgentTiles } from '@tangle-network/ui/chat';
import '@tangle-network/ui/styles/presentation.css';
import type { Agent } from './SandboxOptions';
import './start-box.css';

/** The shared composer the Sandbox app's message box is built on. It opens New sandbox with the agent chosen and the words waiting (Sandbox reads `harness` and `prompt`). */
export default function StartBox({ agents }: { agents: Agent[] }) {
  const [words, setWords] = useState('');
  const [agent, setAgent] = useState(agents[0].id);
  const start = () => {
    const to = `/dashboard/new?${new URLSearchParams({ harness: agent, ...(words.trim() && { prompt: words.trim() }) })}`;
    location.href = `https://sandbox.tangle.tools/login?${new URLSearchParams({ mode: 'signup', returnTo: to, utm_source: 'tangle-website' })}`;
  };
  return (
    <div className="start-box">
      <ChatComposer value={words} onValueChange={setWords} onSend={start} canSend motion="still"
        placeholder="Clone my repository, find the slowest test and make it twice as fast."
        inputProps={{ 'aria-label': 'What should it do first?', maxLength: 1500 }}
        controls={<ComposerAgentTiles value={agent} onChange={setAgent} agents={agents.map(({ id, name, logo }) => ({ value: id, label: name, icon: <><img src={logo} width="28" height="28" alt="" />{id === agent && <span className="start-check"><Check size={10} strokeWidth={4} /></span>}</> }))} />} />
    </div>
  );
}
