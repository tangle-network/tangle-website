import { useState, type CSSProperties, type ReactNode } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { codePreStyle, codePresentation, codeSurfacePresentation, codeTextStyle } from '@tangle-network/ui/code-presentation';
import '@tangle-network/ui/styles/code-surfaces.css';
import { hourlyPrice } from '../../data/sandbox-hour.mjs';
import type { OptionCode } from './option-code';
import type { Rates } from './price';
import './sandbox-options.css';

// One sandbox, taken apart: six plates on one axis in isometric projection. The labels hold the settings, and each prints
// the option that sets it (option-code.ts).
export type Size = { name: string; cpu: number; memory: number; diskGB: number };
export type Agent = { id: string; name: string; logo: string };
const W = 300, D = 220, T = 10, GAP = 160, CX = 600, TOP = 24, HALF = (W + D) * .433;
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

const rules = [
  { id: 'open', name: 'Every site', text: 'It can reach any public site.', passes: 3 },
  { id: 'strict', name: 'A short list', text: 'It can reach the sites you list, its model and Tangle.', passes: 2 },
  { id: 'blocked', name: 'Nothing', text: 'No traffic leaves, not even to a model.', passes: 0 },
];
const runtimes = [
  { id: 'firecracker', name: 'Firecracker', text: 'A microVM with its own Linux kernel. It can run Docker containers inside.' },
  { id: 'docker', name: 'Docker', text: 'A container that shares its host’s Linux kernel.' },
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

/** The option as an editor sets it out, on the site's code surface. */
function Code({ lines }: { lines: OptionCode[string] }) {
  return (
    <div className={`im-code ${codePresentation.root} ${codeSurfacePresentation.codeRoles}`} data-code-scheme="light">
      <pre style={{ ...codePreStyle, padding: 'var(--im-pad)', lineHeight: 'var(--im-line)' }}><code style={codeTextStyle}>{lines.map((line, i) => <span key={i}>{i > 0 && '\n'}{line.map(([text, color], j) => <span key={j} style={{ color }}>{text}</span>)}</span>)}</code></pre>
    </div>
  );
}

/** Processors as chips and memory as sticks, two GiB each. */
function Parts({ cpu, memory }: Size) {
  const across = cpu > 4 ? 4 : cpu > 1 ? 2 : 1, down = Math.ceil(cpu / across), w = Math.min(62, (138 - (across - 1) * 10) / across), d = Math.min(62, (106 - (down - 1) * 14) / down);
  return <>
    {Array.from({ length: cpu }, (_, i) => <Block key={`c${i}`} x={14 + (i % across) * (w + 10)} y={100 + Math.floor(i / across) * (d + 14)} w={w} d={d} h={13} />)}
    {Array.from({ length: memory / 2 }, (_, i) => <Block key={`m${i}`} x={178 + i * 14} y={100} w={8} d={106} h={24} />)}
  </>;
}

/** A microVM carries its own kernel, with containers on it. A container is one box. */
function Runtime({ vm }: { vm: boolean }) {
  if (!vm) return <Block x={62} y={62} w={176} d={128} h={56} label="container" />;
  return <>
    <Block x={10} y={120} w={278} d={88} h={30} label="Linux kernel" />
    {['postgres', 'redis', 'your app'].map((name, i) => <Block key={name} x={i === 1 ? 154 : i ? 82 : 10} y={154} z={i === 2 ? 64 : 30} w={134} d={54} h={34} label={name} />)}
  </>;
}

/** What you choose for one sandbox, drawn as the computer it makes. */
export default function SandboxOptions({ sizes, rates, agents, code }: { sizes: Size[]; rates: Rates; agents: Agent[]; code: OptionCode }) {
  const [who, setWho] = useState(agents[0].id);
  const [kind, setKind] = useState('firecracker');
  const [shape, setShape] = useState('Medium');
  const [net, setNet] = useState('strict');
  const agent = agents.find((a) => a.id === who)!, size = sizes.find((s) => s.name === shape)!, rule = rules.find((n) => n.id === net)!, runtime = runtimes.find((n) => n.id === kind)!;
  const vm = kind === 'firecracker';
  const hour = hourlyPrice(rates, size.cpu, size.memory, size.diskGB).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const pick = (name: string, value: string, set: (value: string) => void, options: { value: string; label: ReactNode }[]) => (
    <SegmentedControl className="im-pick" aria-label={name} value={value} onValueChange={set} options={options} />
  );
  const plates: { name: string; text: string; code: string; set?: ReactNode; draw: ReactNode }[] = [
    { name: 'Agent', text: 'Claude Code, Codex, OpenCode or Pi.', code: `agent-${agent.id}`,
      set: pick('Agent', who, setWho, agents.map((a) => ({ value: a.id, label: <img src={a.logo} width="26" height="26" alt={a.name} title={a.name} /> }))),
      draw: <><Block x={90} y={50} w={120} d={120} h={20} /><image key={agent.id} href={agent.logo} width="96" height="96" transform={`matrix(.866 .5 -.866 .5 ${at(102, 62, 20)})`} /></> },
    { name: 'Terminal', text: 'Open it in your browser while the agent works.', code: 'terminal',
      draw: [vm ? '$ docker ps' : '$ git pull', '$ npm test'].map((word, i) => <text key={word} className="im-word" transform={`matrix(.866 .5 -.866 .5 ${at(26, 140 + i * 44)})`}>{word}{i === 1 && <tspan className="im-caret">▌</tspan>}</text>) },
    { name: 'Runtime', text: runtime.text, code: `runtime-${kind}`,
      set: pick('Runtime', kind, setKind, runtimes.map((r) => ({ value: r.id, label: r.name }))), draw: <Runtime vm={vm} /> },
    { name: 'Files', text: 'They stay when you stop it. Save a copy and go back to it any time.', code: 'files',
      draw: Array.from({ length: 10 }, (_, i) => <Block key={i} x={14 + (i % 5) * 56} y={102 + Math.floor(i / 5) * 56} w={42} d={42} h={8 + ((i * 7) % 5) * 7} />) },
    { name: 'Processors and memory', text: `${size.cpu} vCPU, ${size.memory} GiB and ${size.diskGB} GB of disk for ${hour} an hour.`, code: `size-${shape}`,
      set: pick('Size', shape, setShape, sizes.map((s) => ({ value: s.name, label: s.name }))), draw: <Parts {...size} /> },
    { name: 'Network', text: rule.text, code: `net-${net}`,
      set: pick('Network', net, setNet, rules.map((r) => ({ value: r.id, label: r.name }))),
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
        {plates.map((p, i) => <div key={p.name} className={i % 2 ? 'im-right' : 'im-left'} data-plate={i} style={{ '--y': `${(mid(i) / HEIGHT * 100).toFixed(2)}%` } as CSSProperties}><dt>{p.name}</dt><dd>{p.text}</dd>{p.set && <dd>{p.set}</dd>}<dd><Code lines={code[p.code]} /></dd></div>)}
      </dl>
    </div>
  );
}
