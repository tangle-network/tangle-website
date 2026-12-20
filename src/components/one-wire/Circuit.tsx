import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Wire } from '@tangle-network/ui/story';

type Point = [number, number];
type Route = {
  from: string;
  to: string;
  start: Point;
  end: Point;
  d: string;
  branch?: string;
  selected?: boolean;
  side?: boolean;
  coupler?: Point;
};

const endpoints: Record<string, string> = {
  apps: '#integrations .orbits',
  workflow: '#integrations .tpl-card:not([hidden])',
  plans: '#pricing .plan-table',
  start: '#start .wrap',
};
const destinations: Record<string, [string, string]> = {
  task: ['agents', 'Choose an agent'], console: ['terminal', 'Watch the terminal'],
  preview: ['use-cases', 'Open the Sandbox preview'], profile: ['program', 'Define the profile'],
  machine: ['machine', 'Create the sandbox'], run: ['run', 'Send the prompt'], watch: ['watch', 'Get the watch link'],
  compare: ['benchmark', 'Compare coding agents'], climb: ['hill', 'Follow the hill climb'],
  apps: ['integrations', 'Connect apps'], workflow: ['tpl-go', 'See the workflow'],
  price: ['why', 'Calculate a bill'], plans: ['pricing', 'Compare plans'],
  start: ['start', 'Start a sandbox'], footer: ['footer-jack', 'Go to the footer'],
};

const deviceSelector = (id: string) => endpoints[id] ?? `[data-plug="${id}"]`;

function paths(root: HTMLElement) {
  const rect = root.getBoundingClientRect();
  const mobile = rect.width < 940;
  const anchor = (id: string) => {
    const el = root.querySelector<HTMLElement>(deviceSelector(id));
    if (!el) return;
    const box = el.getBoundingClientRect();
    const bay = (el.closest('[data-bay]') ?? el).getBoundingClientRect();
    return {
      x: box.left + box.width / 2 - rect.left, y: box.top - rect.top, bottom: box.bottom - rect.top,
      top: bay.top - rect.top, low: bay.bottom - rect.top, left: box.left - rect.left, right: box.right - rect.left,
    };
  };
  const result: Route[] = [];
  function join(from: string, to: string) {
    const a = anchor(from), b = anchor(to);
    if (!a || !b) return;
    const x = a.x, y = a.bottom, u = b.x, v = b.y;
    let d: string, coupler: Point | undefined;
    const junction = ['task', 'preview', 'profile', 'compare', 'apps', 'price', 'start'].includes(to);
    // On a phone the copy fills the row. Wrap around it, leaving the centres of both sockets clear.
    if (mobile && !['workflow', 'start', 'footer'].includes(to) && (b.y - b.top > 72 || to === 'profile')) {
      const dir = ['machine', 'watch', 'climb', 'price'].includes(to) ? 1 : -1;
      const side = dir > 0 ? rect.width - 10 : 10;
      const top = y + Math.min(48, (v-y) / 4), low = v - 40, r = 20;
      if (junction) coupler = [(side + u) / 2, low];
      d = `M${x} ${y} V${top-r} Q${x} ${top} ${x+dir*r} ${top} H${side-dir*r} Q${side} ${top} ${side} ${top+r}
        V${low-r} Q${side} ${low} ${side-dir*r} ${low} H${u+dir*r} Q${u} ${low} ${u} ${low+r} V${v}`;
    } else {
      let y1 = Math.max(y, a.low), y2 = Math.min(v, b.top);
      if (to === 'profile') y2 = Math.min(v, y1 + 128);
      if (['price', 'plans', 'apps'].includes(to)) y2 = v;
      if (y2 <= y1) { y1 = y; y2 = v; }
      const mid = (y1 + y2) / 2, dir = Math.sign(u - x);
      const r = Math.min((y2 - y1) * .4, Math.abs(u - x) / 2, 72);
      if (junction) coupler = [(x + u) / 2, mid];
      d = `M${x} ${y} V${mid-r} Q${x} ${mid} ${x+dir*r} ${mid} H${u-dir*r} Q${u} ${mid} ${u} ${mid+r} V${v}`;
    }
    result.push({ from, to, d, coupler, start:[x,y], end:[u,v] });
  }
  join('hero', 'task');
  const cards = [...root.querySelectorAll<HTMLElement>('[data-agent]')];
  const task = anchor('task');
  if (task) {
    const x = task.x, y = task.bottom, half = rect.width / 2;
    for (const card of cards) {
      const id = card.dataset.agent!;
      const b = anchor(id)!;
      const selected = card.hasAttribute('data-chosen');
      const u = b.x, v = b.y;
      const multi = b.y > cards[0].getBoundingClientRect().top - rect.top + 10;
      const dest = multi ? (u < half ? b.right : b.left) : u;
      const depth = multi ? (v + b.bottom) / 2 : v;
      const d = multi
        ? `M${x} ${y} V${depth-14} Q${half} ${depth} ${dest} ${depth}`
        : `M${x} ${y} C${x} ${y+(v-y)*.65} ${u} ${v-(v-y)*.65} ${u} ${v}`;
      result.push({ from: 'task', to: id, branch: card.querySelector('strong')!.textContent!, selected, d, start: [x,y], end: [dest, depth] });
      if (!selected) continue;
      const c = anchor('console');
      if (c && mobile) {
        const sx = u < half ? b.left : b.right, side = u < half ? 8 : rect.width - 8;
        const sy = b.bottom - 22, dir = u < half ? 1 : -1;
        result.push({from: id, to:'console', start:[sx,sy], side:true, end:[c.x,c.y],
          d: `M${sx} ${sy} Q${side} ${sy} ${side} ${sy+16} V${c.y-62} q0 22 ${dir*22} 22 H${c.x-dir*22} Q${c.x} ${c.y-40} ${c.x} ${c.y-18} V${c.y}`});
      } else join(id, 'console');
    }
  }
  const chain = ['console', 'preview', 'profile', 'machine', 'run', 'watch', 'compare', 'climb', 'apps', 'workflow', 'price', 'plans', 'start', 'footer']
    .filter(id => anchor(id));
  chain.slice(1).forEach((id, i) => join(chain[i], id));
  return result.sort((a, b) => Number(!!a.selected) - Number(!!b.selected));
}

function Socket({ at, reverse }: { at: Point; reverse?: boolean }) {
  return <g className="ow-socket" transform={`translate(${at.join(' ')}) rotate(${reverse ? 180 : 0})`}>
    <rect x="-8" y="0" width="16" height="18" rx="4" fill="var(--iris-5)" />
    <rect x="-13" y="-2" width="26" height="11" rx="3" fill="url(#ow-ferrule)" />
    <path d="M-5 12 h10 M-5 15 h10" fill="none" stroke="var(--iris-11)" />
    <rect x="-7" y="2" width="14" height="3" rx="1.5" fill="var(--amber-9)" />
  </g>;
}

function Link({route}: {route: Route}) {
  const {from,to,start,end,branch,selected,side,d,coupler} = route;
  const [target, label] = branch ? ['agents', 'Watch ' + branch] : destinations[to];
  const follow = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (branch) {
      document.querySelector<HTMLButtonElement>(`[data-agent="${to}"] button`)?.click();
      return;
    }
    // On a narrow screen the caption comes before the junction. Follow the cable down to the device.
    const device = document.querySelector<HTMLElement>(deviceSelector(to));
    const direct = matchMedia('(max-width: 939px)').matches || to === 'workflow';
    const destination = direct && device ? device : document.getElementById(target);
    if (!destination) return;
    if (event.detail === 0) {
      destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
    }
    destination.scrollIntoView({
      block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  const fine = branch && !selected;
  const cable = {
    '--wire-width': fine ? 2.5 : 4, '--wire-case-width': fine ? 5 : 9,
    '--wire-pitch': fine ? '175px' : '272px', '--wire-pulse': fine ? '12px' : '24px',
    '--wire-duration': selected ? '1.3s' : fine ? '2.3s' : '1.9s', '--wire-glow': 'none',
  } as CSSProperties;
  return <a className="ow-link" href={branch ? `/?agent=${to}#agents` : '#' + target} aria-label={label}
    onClick={event => { if (event.target === event.currentTarget) follow(event); }}
    tabIndex={coupler ? 0 : -1} data-device={from} data-from={from} data-to={to} data-branch={branch} data-active={selected || undefined}>
    <title>{label}</title>
    <Wire d={d} style={cable} onClick={follow} />
    <path className="ow-reply" d={d} pathLength="1000" />
    {coupler && <g className="ow-coupler" transform={'translate(' + coupler.join(' ') + ')'} onClick={follow}>
      <rect x="-22" y="-22" width="44" height="44" fill="transparent" />
      <circle r="15" /><path d="m-5 -2 5 5 5-5" />
    </g>}
    {!branch && <>{!side && <Socket at={start} />}<Socket at={end} reverse /></>}
  </a>;
}

export default function Circuit() {
  const ref = useRef<SVGSVGElement>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const pending = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const svg = ref.current!;
    const root = svg.closest<HTMLElement>('.ow')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const layout = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = paths(root);
        flushSync(() => setRoutes(next));
      });
    };
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      const next = paths(root);
      flushSync(() => setRoutes(next));
    });
    // The app map and the painting have their own wires. Let them rest outside the viewport.
    const visible = new IntersectionObserver(items => {
      for (const item of items) item.target.toggleAttribute('data-run', item.isIntersecting);
    });
    root.querySelectorAll('[data-circuit], .ow-scene, .ow-cards').forEach(el => visible.observe(el));
    resize.observe(root);
    root.querySelectorAll('[data-plug], [data-bay], .orbits, .plan-table, .tpl-card').forEach(node => resize.observe(node));
    const changes = new MutationObserver(layout);
    changes.observe(root, {subtree: true, attributes: true, attributeFilter: ['data-chosen']});
    layout();
    let scrollFrame = 0;
    const scroll = () => {
      if (reduce.matches || scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        svg.style.setProperty('--wire-offset', -scrollY * .55 + 'px');
        scrollFrame = 0;
      });
    };
    const flash = (event: Event) => {
      if (reduce.matches || !(event.target instanceof Element)) return;
      if (!event.isTrusted && event.target.matches('[role="tab"]')) return;
      const id = event.target.closest('.tpl-card') ? 'workflow' : event.target.closest<HTMLElement>('[data-device]')?.dataset.device;
      if (!id) return;
      pending.current = id;
      layout();
    };
    window.addEventListener('scroll', scroll, {passive: true});
    root.addEventListener('click', flash, true);
    return () => {
      visible.disconnect(); resize.disconnect(); changes.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', scroll);
      root.removeEventListener('click', flash, true);
    };
  }, []);
  useLayoutEffect(() => {
    const observer = new IntersectionObserver(items => items.forEach(item => item.target.toggleAttribute('data-lit', item.isIntersecting)));
    const id = pending.current;
    pending.current = undefined;
    ref.current!.querySelectorAll<SVGAElement>('.ow-link').forEach(node => {
      observer.observe(node);
      if (!id || (node.dataset.from !== id && node.dataset.to !== id)) return;
      const path = node.querySelector<SVGPathElement>('.ow-reply')!;
      const start = node.dataset.from === id ? 36 : -1000;
      path.getAnimations().forEach(a => a.cancel());
      path.animate([start, -964-start, start].map(n => ({strokeDashoffset: n + 'px', opacity:1})),
        {duration: 1250, easing:'ease-in-out'});
    });
    return () => observer.disconnect();
  }, [routes]);
  return <svg ref={ref} role="navigation" aria-label="Follow the cable" className="ow-circuit">
    <defs><linearGradient id="ow-ferrule">
      <stop stopColor="var(--iris-5)" /><stop offset=".3" stopColor="var(--iris-10)" />
      <stop offset="1" stopColor="var(--iris-5)" />
    </linearGradient></defs>
    {routes.map(route => <Link key={route.from + '-' + route.to} route={route} />)}
  </svg>;
}
