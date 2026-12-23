import { useState, type ReactNode } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { hourlyPrice } from '../../data/sandbox-hour.mjs';
import type { Rates } from './price';
import './sandbox-options.css';

export type Size = { name: string; cpu: number; memory: number };
export type Agent = { id: string; name: string; logo: string };
const DISK = 50;

const network = [
  { value: 'open', label: 'Every site', text: 'It can reach any public site.', code: 'egressPolicy: { mode: "open" }' },
  { value: 'strict', label: 'A short list', text: 'It can reach the sites you list, its model and Tangle.', code: 'egressPolicy: { mode: "strict", allowDomains: ["github.com"] }' },
  { value: 'blocked', label: 'Nothing', text: 'No traffic leaves, not even to a model.', code: 'egressPolicy: { mode: "blocked" }' },
];

/** What you choose for one sandbox, each with the SDK option that sets it. */
export default function SandboxOptions({ sizes, rates, agents }: { sizes: Size[]; rates: Rates; agents: Agent[] }) {
  const [who, setWho] = useState(agents[0].id);
  const [shape, setShape] = useState('Medium');
  const [net, setNet] = useState('strict');
  const agent = agents.find((a) => a.id === who)!, size = sizes.find((s) => s.name === shape)!, rule = network.find((n) => n.value === net)!;
  const hour = hourlyPrice(rates, size.cpu, size.memory, DISK).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const options: { name: string; text: string; code: string; control?: ReactNode }[] = [
    { name: 'Agent', text: `${agent.name}, or one you wrote.`, code: `backend: { type: "${agent.id}" }`,
      control: <SegmentedControl aria-label="Agent" size="lg" value={who} onValueChange={setWho} options={agents.map((a) => ({ value: a.id, label: <img src={a.logo} width="26" height="26" alt={a.name} title={a.name} /> }))} /> },
    { name: 'Processors and memory', text: `${size.cpu} vCPU, ${size.memory} GiB and ${DISK} GB of disk for ${hour} an hour.`, code: `resources: { cpuCores: ${size.cpu}, memoryMB: ${size.memory * 1024}, diskGB: ${DISK} }`,
      control: <SegmentedControl aria-label="Size" size="lg" value={shape} onValueChange={setShape} options={sizes.map((s) => ({ value: s.name, label: s.name }))} /> },
    { name: 'Network', text: rule.text, code: rule.code,
      control: <SegmentedControl aria-label="Network" size="lg" value={net} onValueChange={setNet} options={network.map(({ value, label }) => ({ value, label }))} /> },
    { name: 'Terminal', text: 'Open it in your browser while the agent works.', code: 'webTerminalEnabled: true' },
    { name: 'Docker', text: 'Run containers inside it, on a Firecracker microVM with its own Linux kernel.', code: 'runtime: "firecracker"' },
    { name: 'Files', text: 'They stay when you stop it. Save a copy and go back to it any time.', code: 'await box.snapshot()' },
  ];
  return (
    <dl className="sandbox-options">
      {options.map((s) => <div key={s.name}><dt>{s.name}</dt><dd>{s.text}</dd>{s.control && <dd>{s.control}</dd>}<dd className="sandbox-options-code">{s.code}</dd></div>)}
    </dl>
  );
}
