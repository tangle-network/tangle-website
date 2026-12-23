import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as Point, type ReactNode } from 'react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { hourLabel, hourlyPrice } from '../../data/sandbox-hour.mjs';
import type { Player } from './machine/player';
import type { MachinePart, MachineSetup } from './machine/scene';
import type { Rates } from './price';
import './sandbox-options.css';

export type Size = { name: string; cpu: number; memory: number };
export type Agent = { id: string; name: string; logo: string };
type Timeline = typeof import('./machine/timeline');
type Rule = MachineSetup['rule'];
const DISK = 50;

const network: { value: Rule; label: string; text: string; code: string }[] = [
  { value: 'open', label: 'Every site', text: 'It can reach any public site.', code: 'egressPolicy: { mode: "open" }' },
  { value: 'strict', label: 'A short list', text: 'Only the sites you list, its model and Tangle. To pull images, list their registry too.', code: 'egressPolicy: { mode: "strict", allowDomains: ["github.com", "registry.npmjs.org"] }' },
  { value: 'blocked', label: 'Nothing', text: 'No traffic leaves, not even to a model.', code: 'egressPolicy: { mode: "blocked" }' },
];
const parts: { id: MachinePart; name: string }[] = [
  { id: 'terminal', name: 'Terminal' }, { id: 'image', name: 'Image' }, { id: 'redis', name: 'redis' }, { id: 'postgres', name: 'postgres' }, { id: 'app', name: 'app' },
  { id: 'agent', name: 'Agent' }, { id: 'size', name: 'Size' }, { id: 'gate', name: 'Network' },
];

/**
 * One sandbox as an open computer that replays a recording, with what you choose for it and the SDK option that sets each.
 * Until the machine can be drawn, and wherever it cannot, a picture of its finished moment stands in the same place.
 */
export default function SandboxOptions({ sizes, rates, agents, stills }: { sizes: Size[]; rates: Rates; /** An agent with no logo is shown by its name alone. */ agents: (Omit<Agent, 'logo'> & { logo?: string })[]; stills: Record<string, { wide: string; middle: string; tall: string }> }) {
  const [who, setWho] = useState(agents[0].id), [shape, setShape] = useState('Large'), [net, setNet] = useState<Rule>('strict'), [changed, setChanged] = useState('');
  const [timeline, setTimeline] = useState<Timeline>(), [part, setPart] = useState<MachinePart | null>(null), [stopped, setStopped] = useState(false), [over, setOver] = useState<MachinePart | null>(null);
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null), steps = useRef<HTMLDivElement>(null), said = useRef<HTMLElement>(null), spots = useRef<Partial<Record<MachinePart, HTMLButtonElement | null>>>({});
  const player = useRef<Player>(undefined), logos = useRef<Record<string, HTMLImageElement>>({}), setup = useRef<MachineSetup>(undefined);
  const agent = agents.find((a) => a.id === who)!, size = sizes.find((s) => s.name === shape)!, rule = network.find((n) => n.value === net)!, live = !!timeline;
  const hour = hourLabel(hourlyPrice(rates, size.cpu, size.memory, DISK));

  useEffect(() => {
    const css = getComputedStyle(root.current!);
    setup.current = { agent: { id: agent.id, name: agent.name }, logos: logos.current, cpu: size.cpu, memory: size.memory, rule: net, sans: css.getPropertyValue('--sans') || 'sans-serif', mono: css.getPropertyValue('--mono') || 'monospace' };
    player.current?.configure(setup.current);
  }, [agent, size, net]);

  useEffect(() => {
    let gone = false;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const begin = async () => {
      const [{ Player }, moments] = await Promise.all([import('./machine/player'), import('./machine/timeline'), ...agents.map(async ({ id, logo }) => {
        if (!logo) return; const image = new Image(512, 512); image.src = logo; await image.decode().catch(() => undefined); if (image.complete && image.naturalWidth) logos.current[id] = image;
      })]);
      if (gone) return;
      const made = await Player.start({
        root: root.current!, stage: stage.current!, canvas: canvas.current!, tags: tags.current!, failed: () => { setPart(null); setStopped(false); setTimeline(undefined); player.current = undefined; },
        find: { range: () => range.current, steps: () => steps.current, said: () => said.current, spot: (id) => spots.current[id] ?? null },
      }, setup.current!);
      if (gone || !made) return made?.stop();
      player.current = made; made.configure(setup.current!); setTimeline(moments);
    };
    // The page comes first: nothing of the machine is fetched until the page has loaded and the browser is idle.
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => void begin(), { timeout: 2000 }) : setTimeout(() => void begin(), 200));
    if (!calm && !saving) if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
    return () => { gone = true; removeEventListener('load', idle); player.current?.stop(); player.current = undefined; };
  }, []);

  useEffect(() => {
    player.current?.open(part); if (!part) return;
    (panel.current?.offsetParent ? panel.current : root.current!.querySelector<HTMLElement>(`[data-for="${part}"] [aria-checked="true"]`))?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [part, live]);
  useEffect(() => { if (player.current) { player.current.hover = over; player.current.touch(); } }, [over]);

  const show = (id: MachinePart) => {
    const p = player.current!, { NET, BOXES, playAt } = timeline!; setOver(null); setPart(id);
    // a part opens at a moment when it is there
    const need = id === 'image' ? playAt(5.4) : id === 'gate' ? NET + 0.02 : id in BOXES ? 8.82 : 0;
    if (p.play < need) p.seek(need);
  };
  const close = () => { const from = part; setPart(null); requestAnimationFrame(() => { const spot = from && spots.current[from]; if (spot) { spot.hidden = false; spot.focus({ preventScroll: true }); } }); };
  const power = () => { setPart(null); setStopped(!stopped); if (stopped) player.current!.play = Math.max(timeline!.playAt(20.5), 0); player.current!.power(stopped); };
  const goto = (at: number, how?: { until?: number; stay?: boolean }) => { setPart(null); setStopped(false); player.current!.from = 0.16; player.current!.seek(at, how); };
  const chooseNet = (value: Rule) => {
    setNet(value); setChanged('gate'); const p = player.current; if (!p || !timeline) return;
    setStopped(false); setPart((now) => (now === 'gate' ? now : null)); p.from = timeline.NET; p.seek(timeline.NET + 0.02);
  };

  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; on: boolean }>(undefined);
  const down = (e: Point) => { const p = player.current; if (p && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, yaw: p.yaw, pitch: p.pitch, on: false }; };
  const turn = (e: Point) => {
    const d = drag.current, p = player.current; if (!d || !p) return; if (!e.buttons) { drag.current = undefined; return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on && Math.hypot(dx, dy) < 7) return;
    if (!d.on) { d.on = true; stage.current!.setPointerCapture(e.pointerId); }
    p.yaw = Math.max(-0.75, Math.min(0.75, d.yaw - dx * 0.0042)); if (e.pointerType === 'mouse') p.pitch = Math.max(-0.4, Math.min(0.55, d.pitch + dy * 0.0035)); p.touch();
  };
  const up = () => { const moved = drag.current?.on; drag.current = undefined; if (!moved) return; const stop = (e: Event) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 60); };

  const line = (id: string, text: string) => <code key={id + text} className="machine-code" data-new={changed === id || undefined}>{text}</code>;
  const options: Partial<Record<MachinePart, { name: string; body: ReactNode }>> = {
    agent: { name: 'Agent', body: <><SegmentedControl aria-label="Agent" size="lg" value={who} onValueChange={(id) => { setWho(id); setChanged('agent'); }} options={agents.map((a) => ({ value: a.id, label: <span className="machine-agent">{a.logo && <img src={a.logo} width="22" height="22" alt="" />}{a.name}</span> }))} />{line('agent', `backend: { type: "${agent.id}" }`)}</> },
    size: { name: 'Size', body: <><p>{size.cpu} vCPU, {size.memory} GiB, {DISK} GB disk. <b>{hour}</b> an hour.</p><SegmentedControl aria-label="Size" size="lg" value={shape} onValueChange={(name) => { setShape(name); setChanged('size'); }} options={sizes.map((x) => ({ value: x.name, label: x.name }))} />{line('size', `resources: { cpuCores: ${size.cpu}, memoryMB: ${size.memory * 1024}, diskGB: ${DISK} }`)}</> },
    gate: { name: 'Network', body: <><p>{rule.text}</p><SegmentedControl aria-label="Network" size="lg" value={net} onValueChange={chooseNet} options={network.map(({ value, label }) => ({ value, label }))} />{line('gate', rule.code)}</> },
  };
  const log = useMemo(() => (part === 'terminal' && timeline ? timeline.terminal(net === 'strict' ? 200 : 99, true).lines.map((l) => l.map((x) => x[1]).join('')).join('\n').replace(/[\u2714\u2139]/g, '$&\uFE0E') : ''), [part, net, timeline]);
  const opened = part && timeline ? parts.find((p) => p.id === part)! : undefined, still = stills[agent.id] ?? stills[agents[0].id];

  return (
    <div className="machine" ref={root} data-live={live || undefined} data-part={part || undefined} data-panel={opened && !options[opened.id] ? '' : undefined} data-off={stopped || undefined}>
      <div className="machine-stage" ref={stage} onPointerDown={down} onPointerMove={turn} onPointerUp={up} onPointerCancel={up}>
        <picture><source media="(max-width: 719px)" srcSet={still.tall} width="780" height="1200" /><source media="(max-width: 1180px)" srcSet={still.middle} width="2000" height="1360" /><img src={still.wide} width="2880" height="1360" loading="lazy" decoding="async" alt={`An open computer. ${agent.name} is a block inside it, beside a built image, three running containers joined by cables, and a network gate that refused pastebin.com. Its screen shows three passing tests.`} /></picture>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="machine-tags" ref={tags} aria-hidden="true" />
        {live && parts.map((p) => <button key={p.id} type="button" className="machine-spot" data-part={p.id} hidden ref={(node) => { spots.current[p.id] = node; }} aria-label={`Open ${p.name}`} onClick={() => show(p.id)} onPointerEnter={() => setOver(p.id)} onPointerLeave={() => setOver(null)}><span>{p.name}</span></button>)}
        {live && <button type="button" className="machine-spot machine-power" ref={(node) => { spots.current.power = node; }} aria-label={stopped ? 'Start the computer' : 'Stop the computer'} onClick={power} />}
        {stopped && <div className="machine-off" role="status"><p>Stopped. The files are still here.</p><Button size="lg" onClick={power}>Start it</Button></div>}
        {part && <Button className="machine-back" variant="outline" size="lg" onClick={close}>Whole computer</Button>}
      </div>
      {opened && timeline && (
        <div className="machine-panel" data-option={options[opened.id] ? '' : undefined} ref={panel} tabIndex={-1} role="region" aria-label={opened.name}>
          <h3>{opened.name}</h3>
          {options[opened.id]?.body}
          {part === 'terminal' && <><p>Open it in your browser while the agent works.</p>{line('terminal', 'webTerminalEnabled: true')}<pre className="machine-log" tabIndex={0} aria-label="The whole recording">{log}</pre></>}
          {part === 'image' && <><p>Docker runs inside, so the image was built here: eight layers, 245 MB on disk.</p>{line('image', 'runtime: "firecracker"')}<ol>{[...timeline.LAYERS].reverse().map((l) => <li key={l.name} data-yours={l.yours || undefined}><b>{l.size}</b><span className="machine-made">{l.made}</span></li>)}</ol></>}
          {part === 'app' && <><p>{timeline.BOXES.app.ip}, port 3000. Pick a request to follow it.</p><div className="machine-requests">{timeline.REQUESTS.map((r) => <button key={r.at} type="button" onClick={() => { goto(r.at - 0.02, { until: r.end + 0.05 }); steps.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true }); }}><b>{r.name}</b><span>{r.took}</span><span className="machine-made">{r.log}</span></button>)}</div></>}
          {part === 'postgres' && <><p>{timeline.BOXES.postgres.ip}, port 5432. It holds one order: two oak tables.</p><p><b>15.7 ms</b> for the first read, through the app.</p></>}
          {part === 'redis' && <><p>{timeline.BOXES.redis.ip}, port 6379. It keeps the last answer for 30 seconds.</p><p><b>8.0 ms</b> for the second read, through the app.</p></>}
        </div>
      )}
      <div className="machine-bar">
        <div className="machine-steps" ref={steps} style={{ '--at': 0 } as CSSProperties}>
          {timeline && <>
            <div>{timeline.CHAPTERS.map((c, i, all) => <button key={c.name} type="button" style={{ '--w': (all[i + 1]?.at ?? timeline.END) - (i ? c.at : 0) } as CSSProperties} onClick={() => goto(c.at)}>{c.name}</button>)}</div>
            <input ref={range} type="range" min="0" max={timeline.END} step="0.01" defaultValue="0" aria-label="Scrub the recording" onChange={(e) => goto(+e.target.value, { stay: true })}
              onKeyDown={(e) => { const by = { ArrowLeft: -0.4, ArrowDown: -0.4, ArrowRight: 0.4, ArrowUp: 0.4 }[e.key]; if (by) { e.preventDefault(); goto(Math.max(0, Math.min(timeline.END, player.current!.play + by)), { stay: true }); } }} />
          </>}
        </div>
        <b className="machine-said" ref={said} aria-hidden="true" />
        <p><b>Open any part.</b> Recorded from a shell in a Tangle sandbox, with the build sped up and the requests slowed down.</p>
      </div>
      <div className="machine-options">
        {Object.entries(options).map(([id, { name, body }]) => <div key={id} data-for={id} data-over={over === id || part === id || undefined} onPointerEnter={() => setOver(id as MachinePart)} onPointerLeave={() => setOver(null)}><h3>{name}</h3>{body}</div>)}
      </div>
    </div>
  );
}
