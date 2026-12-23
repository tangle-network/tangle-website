import { useState, type CSSProperties, type ReactNode } from 'react';
import { hourlyPrice } from '../../data/sandbox-hour.mjs';
import type { Rates } from './price';
import './sandbox-options.css';

// One sandbox, taken apart: six plates on one axis in isometric projection. The labels hold the settings, and each prints
// the option that sets it. Everything drawn runs together in one Firecracker sandbox.
export type Size = { name: string; cpu: number; memory: number };
export type Agent = { id: string; name: string; logo: string };
const W = 300, D = 220, T = 10, GAP = 130, CX = 600, TOP = 24, HALF = (W + D) * .433, DISK = 50;
const HEIGHT = TOP + (W + D) / 2 + 5 * GAP + T + 16;
const at = (x: number, y: number, z = 0) => [(CX + (x - y) * .866 + (D - W) * .433).toFixed(1), (TOP + (x + y) * .5 - z).toFixed(1)].join(' ');
const face = (...points: [number, number, number][]) => `M${points.map((p) => at(...p)).join('L')}Z`;
const mid = (i: number) => TOP + (i % 2 ? W : D) / 2 + i * GAP;

function Block({ x, y, w, d, h, z = 0, label }: { x: number; y: number; w: number; d: number; h: number; z?: number; label?: string }) {
  return <>
    <path className="im-side" d={face([x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h])} />
    <path className="im-edge" d={face([x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h])} />
    <path className="im-top" d={face([x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h])} />
    {label && <text className="im-name" transform={`matrix(.866 .5 0 1 ${at(x + 12, y + d, z + h - 25)})`}>{label}</text>}
  </>;
}

const hosts = ['github.com', 'registry.npmjs.org', 'pastebin.com'];
const rules = [
  { id: 'open', name: 'Every site', text: 'It can reach any public site.', passes: 3, code: 'egressPolicy: { mode: "open" }' },
  { id: 'strict', name: 'A short list', text: 'It can reach the sites you list, its model and Tangle.', passes: 2, code: 'egressPolicy: { mode: "strict", allowDomains: ["github.com", "registry.npmjs.org"] }' },
  { id: 'blocked', name: 'Nothing', text: 'No traffic leaves, not even to a model.', passes: 0, code: 'egressPolicy: { mode: "blocked" }' },
];
const ROWS = [48, 106, 164], WALL = 188;

/** The gate: a wall with an opening for each host that may pass. A packet to any other host stops at the wall. */
function Gate({ passes, open }: { passes: number; open: boolean }) {
  const cuts = [10, ...ROWS.slice(0, passes).flatMap((y) => [y - 11, y + 11]), 210];
  const way = (y: number, to: number) => `M${at(58, 152)}L${at(118, y)}L${at(to, y)}`;
  return <>
    {ROWS.map((y, i) => <path key={y} className={i < passes ? 'im-line' : 'im-line im-shut'} d={way(y, i < passes ? 282 : WALL - 4)} />)}
    <Block x={14} y={130} w={44} d={44} h={16} />
    {!open && cuts.map((from, i) => i % 2 === 0 && cuts[i + 1] - from > 2 && <Block key={from} x={WALL} y={from} w={9} d={cuts[i + 1] - from} h={26} />)}
    {ROWS.map((y, i) => i < passes && <circle key={y} className="im-host" r="6" cx={at(282, y).split(' ')[0]} cy={at(282, y).split(' ')[1]} />)}
    {ROWS.map((y, i) => <circle key={`${y}${passes}`} className={i < passes ? 'im-packet' : 'im-packet im-lost'} r="5.5"><animateMotion dur="2.6s" begin={`${-i * .9}s`} repeatCount="indefinite" path={way(y, i < passes ? 282 : WALL - 4)} /></circle>)}
  </>;
}

/** Processors as chips and memory as sticks, two GiB each. */
function Parts({ cpu, memory }: Size) {
  const across = cpu > 4 ? 4 : cpu > 1 ? 2 : 1, down = Math.ceil(cpu / across), w = Math.min(62, (138 - (across - 1) * 10) / across), d = Math.min(62, (106 - (down - 1) * 14) / down);
  return <>
    {Array.from({ length: cpu }, (_, i) => <Block key={`c${i}`} x={14 + (i % across) * (w + 10)} y={100 + Math.floor(i / across) * (d + 14)} w={w} d={d} h={13} />)}
    {Array.from({ length: memory / 2 }, (_, i) => <Block key={`m${i}`} x={178 + i * 14} y={100} w={8} d={106} h={24} />)}
  </>;
}

/** What you choose for one sandbox, drawn as the computer it makes. */
export default function SandboxOptions({ sizes, rates, agents }: { sizes: Size[]; rates: Rates; agents: Agent[] }) {
  const [who, setWho] = useState(agents[0].id);
  const [shape, setShape] = useState('Medium');
  const [net, setNet] = useState('strict');
  const agent = agents.find((a) => a.id === who)!, size = sizes.find((s) => s.name === shape)!, rule = rules.find((n) => n.id === net)!;
  const hour = hourlyPrice(rates, size.cpu, size.memory, DISK).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const pick = (name: string, value: string, set: (value: string) => void, options: { value: string; label: ReactNode; title?: string }[]) => (
    <div className="im-pick" role="group" aria-label={name}>{options.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} aria-label={o.title} title={o.title} onClick={() => set(o.value)}>{o.label}</button>)}</div>
  );
  const plates: { name: string; text: string; code: string; set?: ReactNode; draw: ReactNode }[] = [
    { name: 'Agent', text: 'Claude Code, Codex, OpenCode or Pi.', code: `backend: { type: "${agent.id}" }`,
      set: pick('Agent', who, setWho, agents.map((a) => ({ value: a.id, title: a.name, label: <img src={a.logo} width="26" height="26" alt="" /> }))),
      draw: <><Block x={90} y={50} w={120} d={120} h={20} /><image key={agent.id} href={agent.logo} width="96" height="96" transform={`matrix(.866 .5 -.866 .5 ${at(102, 62, 20)})`} /></> },
    { name: 'Terminal', text: 'Open it in your browser while the agent works.', code: 'webTerminalEnabled: true',
      draw: ['$ docker ps', '$ npm test'].map((word, i) => <text key={word} className="im-word" transform={`matrix(.866 .5 -.866 .5 ${at(26, 140 + i * 44)})`}>{word}{i === 1 && <tspan className="im-caret">▌</tspan>}</text>) },
    { name: 'Docker', text: 'Run containers inside it, on a Firecracker microVM with its own Linux kernel.', code: 'runtime: "firecracker"',
      draw: <><Block x={10} y={150} w={134} d={54} h={34} label="postgres" /><Block x={154} y={150} w={134} d={54} h={34} label="redis" /><Block x={82} y={150} z={34} w={134} d={54} h={34} label="your app" /></> },
    { name: 'Files', text: 'They stay when you stop it. Save a copy and go back to it any time.', code: 'await box.snapshot()',
      draw: Array.from({ length: 10 }, (_, i) => <Block key={i} x={14 + (i % 5) * 56} y={102 + Math.floor(i / 5) * 56} w={42} d={42} h={8 + ((i * 7) % 5) * 7} />) },
    { name: 'Processors and memory', text: `${size.cpu} vCPU, ${size.memory} GiB and ${DISK} GB of disk for ${hour} an hour.`, code: `resources: { cpuCores: ${size.cpu}, memoryMB: ${size.memory * 1024}, diskGB: ${DISK} }`,
      set: pick('Size', shape, setShape, sizes.map((s) => ({ value: s.name, label: s.name }))), draw: <Parts {...size} /> },
    { name: 'Network', text: rule.text, code: rule.code,
      set: <>{pick('Network', net, setNet, rules.map((r) => ({ value: r.id, label: r.name })))}
        <ul className="im-hosts">{hosts.map((h, i) => <li key={h} data-refused={i >= rule.passes || undefined}><code>{h}</code>{i < rule.passes ? 'allowed' : 'refused'}</li>)}</ul></>,
      draw: <Gate passes={rule.passes} open={rule.id === 'open'} /> },
  ];
  return (
    <div className="sandbox-computer">
      <svg viewBox={`0 0 1200 ${HEIGHT}`} aria-hidden="true">
        {[[0, 0], [W, 0], [0, D], [W, D]].map(([x, y]) => <path key={`${x}${y}`} className="im-post" d={`M${at(x, y)}L${at(x, y, -5 * GAP)}`} />)}
        {plates.map((p, i) => (
          <g key={p.name} className="im-plate" data-plate={i} transform={`translate(0 ${i * GAP})`} style={{ '--i': i } as CSSProperties}><Block x={0} y={0} w={W} d={D} z={-T} h={T} />{p.draw}</g>
        )).reverse()}
        {plates.map((p, i) => { const x = CX + (i % 2 ? HALF : -HALF);
          return <g key={p.name} className="im-lead" data-plate={i}><path d={`M${x} ${mid(i)}H${i % 2 ? 884 : 316}`} /><circle cx={x} cy={mid(i)} r="4" /></g>; })}
      </svg>
      <dl>
        {plates.map((p, i) => <div key={p.name} className={i % 2 ? 'im-right' : 'im-left'} data-plate={i} style={{ '--y': `${(mid(i) / HEIGHT * 100).toFixed(2)}%` } as CSSProperties}><dt>{p.name}</dt><dd>{p.text}</dd>{p.set && <dd>{p.set}</dd>}<dd className="im-code"><code>{p.code}</code></dd></div>)}
      </dl>
    </div>
  );
}
