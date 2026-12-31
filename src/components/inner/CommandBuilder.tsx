import { Fragment, useState, type ReactNode } from 'react';
import { Field, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import '@tangle-network/ui/styles/presentation.css';
import '../code/code.css';
import { commandPieces } from '../code/command-text';
import { box, face, line, on, text } from './iso';
import './command-builder.css';

type Option = { id: string; name: string; flags: string; logo?: string };
type Size = { name: string; cpu: number; memory: number; diskGB: number; hour: string };
type Key = 'agent' | 'size' | 'reach' | 'runtime' | 'cap' | 'life';

const DEMO = 'tangle-network/sandbox-demo';
/** A repository on GitHub, the one host --git-url takes, written as an owner and a name or as its address. */
const address = (repo: string) => { const path = /^(?:https:\/\/github\.com\/)?(\w[\w-]*\/\w[\w.-]*)\/?$/.exec(repo)?.[1]; return path ? `https://github.com/${path}` : ''; };

// The room: its floor, two walls and what stands in it. Then the kernel under it and the three roads out.
const S = 250, WALL = 100, ROADS = [[500, 30], [420, 106], [340, 182]]; // where each road ends: the three places stand in a row
const Shape = ({ html, ...rest }: { html: string; className?: string; 'data-off'?: boolean; 'data-road'?: string }) => <g {...rest} dangerouslySetInnerHTML={{ __html: html }} />;
const room = box(-12, -12, -14, 12, S + 12, WALL + 14) + box(0, -12, -14, S, 12, WALL + 14) + box(0, 0, -14, S, S, 14);
const kernel = box(-12, -12, -54, S + 12, S + 12, 32, 'soft') + on('left', [-12, S, -22], text('Its own kernel', 16, 24, 23));
const host_ = box(-12, -12, -54, S + 12, S + 80, 32, 'soft') + on('left', [-12, S + 68, -22], text('The host’s kernel', 16, 24, 23))
  + box(16, S + 12, -22, 56, 44, 26) + box(100, S + 12, -22, 56, 44, 26) + box(184, S + 12, -22, 56, 44, 26);
const files = box(22, 172, 0, 50, 50, 14, 'soft') + box(22, 172, 14, 50, 50, 14);
const chips = Array.from({ length: 8 }, (_, i) => box(186 + (i % 2) * 31, 16 + (i >> 1) * 31, 0, 24, 24, 9, 'dark'));
const door = (y: number) => box(266, y - 22, -14, 13, 44, 42, 'dark');
const road = ([x, y]: number[]) => line([[S, y, -14], [x, y, -14]], 'class="road"');
const place = ([x, y]: number[], name: string) => box(x, y - 29, -14, 88, 58, 46) + on('left', [x, y + 29, 32], `<g text-anchor="middle">${text(name, 44, 31, 23)}</g>`)
  + on('top', [x, y - 29, 32], `<g class="shut" text-anchor="middle">${text('blocked', 44, 37, 23)}</g>`);

/** Choices on one side, the sandbox they make on the other, and the command that makes it. */
export default function CommandBuilder({ agents, sizes }: { agents: { id: string; name: string; logo: string }[]; sizes: Size[] }) {
  const [repo, setRepo] = useState(DEMO);
  const [pick, setPick] = useState<Record<Key, string>>({ agent: agents[0].id, size: 'small', reach: 'list', runtime: 'firecracker', cap: '5', life: '1h' });
  const [changed, setChanged] = useState<Key | 'repo'>();

  const clone = address(repo.trim());
  const sites = [clone && 'github.com', 'registry.npmjs.org'].filter(Boolean);
  const options: Record<Key, Option[]> = {
    agent: [...agents.map(({ id, name, logo }) => ({ id, name, logo, flags: `--backend ${id}` })), { id: 'none', name: 'No agent', flags: '--bare' }],
    size: sizes.map(({ name, cpu, memory, diskGB }) => ({ id: name.toLowerCase(), name: `${cpu} vCPU, ${memory} GiB, ${diskGB} GiB disk`, flags: `--size ${name.toLowerCase()}` })),
    reach: [
      { id: 'list', name: clone ? 'Models, npm and GitHub' : 'Models and npm', flags: `--allow-domain ${sites.join(' ')}` },
      { id: 'open', name: 'Every public site', flags: '--open-egress' },
      { id: 'closed', name: 'Nothing, not even a model', flags: '--block-egress' },
    ],
    runtime: [{ id: 'firecracker', name: 'A virtual machine', flags: '--runtime firecracker' }, { id: 'docker', name: 'A Docker container', flags: '--runtime docker' }],
    cap: [{ id: '5', name: '$5', flags: '--max-spend-usd 5' }, { id: '25', name: '$25', flags: '--max-spend-usd 25' }, { id: 'none', name: 'No limit', flags: '' }],
    life: [{ id: '1h', name: '1 hour', flags: '--lifetime 1h' }, { id: '8h', name: '8 hours', flags: '--lifetime 8h' }, { id: '24h', name: '24 hours', flags: '--lifetime 24h' }],
  };
  const chosen = (key: Key) => options[key].find(({ id }) => id === pick[key])!;
  const size = sizes.find(({ name }) => name.toLowerCase() === pick.size)!;
  const agent = agents.find(({ id }) => id === pick.agent);
  const open = { list: [true, true, false], open: [true, true, true], closed: [false, false, false] }[pick.reach]!;

  const lines: { key?: Key | 'repo'; flags: string }[][] = [
    [{ flags: 'tangle sandbox create --name first' }, { key: 'agent', flags: chosen('agent').flags }, { key: 'size', flags: chosen('size').flags }],
    [{ key: 'repo', flags: clone && `--git-url ${clone}` }],
    [{ key: 'reach', flags: chosen('reach').flags }, { key: 'runtime', flags: chosen('runtime').flags }],
    [{ key: 'cap', flags: chosen('cap').flags }, { key: 'life', flags: chosen('life').flags }],
  ].map((row) => row.filter(({ flags }) => flags)).filter((row) => row.length) as { key?: Key | 'repo'; flags: string }[][];
  const command = lines.map((row) => row.map(({ flags }) => flags).join(' ')).join(' \\\n  ');

  const choice = (key: Key, label: string): ReactNode => (
    <Field label={label} htmlFor={`build-${key}`} size="lg">
      <Select value={pick[key]} onValueChange={(id) => { setPick({ ...pick, [key]: id }); setChanged(key); }}>
        <SelectTrigger><SelectValue><span className="build-value">{chosen(key).logo && <img src={chosen(key).logo} width="24" height="24" alt="" />}<span>{chosen(key).name}</span></span></SelectValue></SelectTrigger>
        <SelectContent>{options[key].map(({ id, name, logo }) => <SelectItem key={id} value={id}><span className="build-value">{logo && <img src={logo} width="24" height="24" alt="" />}<span>{name}</span></span></SelectItem>)}</SelectContent>
      </Select>
    </Field>
  );

  return (
    <div className="build">
      <svg className="iso" viewBox="-290 -118 804 488" preserveAspectRatio="xMinYMid slice" role="img" aria-label={`A sandbox with ${agent ? agent.name : 'no agent'} and ${size.cpu} vCPU. It can reach: ${chosen('reach').name}. It runs as: ${chosen('runtime').name}.`}>
        <Shape html={kernel} className="come" data-off={pick.runtime !== 'firecracker'} />
        <Shape html={host_} className="come" data-off={pick.runtime !== 'docker'} />
        <Shape html={room} />
        {chips.map((chip, i) => <Shape key={i} html={chip} className="come" data-off={i >= size.cpu} />)}
        <Shape html={files} className="come" data-off={!clone} />
        <g className="come" data-off={!agent}>
          <Shape html={box(92, 92, 0, 80, 80, 40)} />
          {agent && <g transform={face('top', [92, 92, 40])}><image href={agent.logo} x="13" y="13" width="54" height="54" /></g>}
        </g>
        {['Models', clone ? 'GitHub' : 'npm', 'Web'].map((name, i) => (
          <g key={i} className="way" data-off={!open[i]}><Shape html={road(ROADS[i])} /><Shape html={door(ROADS[i][1])} className="door" /><Shape html={place(ROADS[i], name)} className="place" /></g>
        ))}
      </svg>
      <div className="build-picks">
        <h2 id="build-title">Choose a sandbox and copy its command.</h2>
        <Field className="build-repo" label="Public GitHub repository" htmlFor="build-repo" size="lg" error={repo.trim() && !clone ? 'Write a public GitHub repository as you/your-repository.' : undefined}>
          <Input value={repo} spellCheck={false} autoComplete="off" inputMode="url" placeholder="you/your-repository" onChange={(event) => { setRepo(event.target.value); setChanged('repo'); }} />
        </Field>
        {choice('agent', 'Agent')}{choice('size', 'Size')}{choice('reach', 'It can reach')}{choice('runtime', 'It runs as')}{choice('cap', 'It spends at most')}{choice('life', 'It stops after')}
      </div>
      <div className="build-out code-ink" data-code-scheme="dark" data-code-surface>
        <p><b>{size.hour}</b> an hour<span>Billed by the second, models separately. <a href="#first-run">Sign&nbsp;in</a> before you run it.</span></p>
        <div className="code-command">
          <code className="code-command-text" data-copy-source>{lines.map((row, i) => (
            <span className="build-row" key={i}>{row.map(({ key, flags }, j) => <span key={j} data-new={key === changed && !!key || undefined}>{j > 0 && ' '}{commandPieces(flags).map(({ text, afterSlash, whole }, k) => <Fragment key={k}>{afterSlash && <wbr />}{whole ? <span className="code-word">{text}</span> : text}</Fragment>)}</span>)}{i < lines.length - 1 && ' \\'}</span>
          ))}</code>
          <button type="button" className="code-copy" suppressHydrationWarning data-code-copy={command} aria-label="Copy the command" data-track="cli-build" data-cta="copy-cli-build"><span>Copy</span></button>
          <span className="code-status" role="status" data-code-status />
        </div>
        {/* https://docs.tangle.tools/sandbox/cost says what stops a sandbox and how long its files stay. An agent's turn may outlast --lifetime by two hours; a program started by hand may not. */}
        <p className="build-end">It stops after {agent ? 5 : 15} quiet minutes{pick.cap === 'none' ? ' or' : ','} after {chosen('life').name}{pick.cap !== 'none' && `, or at ${chosen('cap').name} for computer and models`}. {agent && 'An agent that is still working gets at most 2 hours more. '}Its files stay while you have credit.</p>
      </div>
    </div>
  );
}
