import { useState } from 'react';
import { ProductMark, SegmentedControl, Textarea } from '@tangle-network/ui/primitives';
import type { Agent } from './SandboxOptions';
import './job-box.css';

/** The Sandbox app’s New sandbox page in short: the job, the agent and Start. It opens that page with both filled in (Sandbox reads `harness` and `prompt`). */
export default function JobBox({ agents }: { agents: Agent[] }) {
  const [job, setJob] = useState('');
  const [agent, setAgent] = useState(agents[0].id);
  const start = () => {
    const to = `/dashboard/new?${new URLSearchParams({ harness: agent, ...(job.trim() && { prompt: job.trim() }) })}`;
    location.href = `https://sandbox.tangle.tools/login?${new URLSearchParams({ mode: 'signup', returnTo: to, utm_source: 'tangle-website' })}`;
  };
  return (
    <form className="job-box" onSubmit={(event) => { event.preventDefault(); start(); }}>
      <Textarea size="lg" aria-label="What should it do?" rows={3} maxLength={1500} placeholder="Describe the job. The agent gets its own computer to do it on."
        value={job} onChange={(event) => setJob(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); start(); } }} />
      <SegmentedControl className="w-full" size="lg" aria-label="Agent" value={agent} onValueChange={setAgent}
        options={agents.map(({ id, name, logo }) => ({ value: id, label: <span className="job-agent"><ProductMark name={id} src={logo} size={18} decorative />{name}</span> }))} />
      <button type="submit" className="mk-btn mk-primary">Start</button>
    </form>
  );
}
