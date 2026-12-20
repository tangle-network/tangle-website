import { useLayoutEffect, useRef, useState } from 'react';
import { Wire } from '@tangle-network/ui/story';

interface Route {
  from: string;
  to: string;
  d: string;
  branch?: boolean;
  selected?: boolean;
  start: number[];
  end: number[];
}

const endpoints: Record<string, string> = {
  apps: '#integrations .orbits',
  plans: '#pricing .plan-table',
  start: '#start .wrap',
};

function paths(root: HTMLElement) {
  const rect = root.getBoundingClientRect();
  const mobile = rect.width < 940;
  const anchor = (id: string) => {
    const el = root.querySelector<HTMLElement>(endpoints[id] ?? `[data-plug="${id}"]`);
    if (!el) return;
    const box = el.getBoundingClientRect();
    const bay = (el.closest('[data-bay]') ?? el).getBoundingClientRect();
    return {
      id, x: box.left + box.width / 2 - rect.left, y: box.top - rect.top, bottom: box.bottom - rect.top,
      top: bay.top - rect.top, low: bay.bottom - rect.top, left: box.left - rect.left, right: box.right - rect.left,
    };
  };
  const result: Route[] = [];
  function join(from: string, to: string) {
    const a = anchor(from), b = anchor(to);
    if (!a || !b) return;
    const x = a.x, y = a.bottom, u = b.x, v = b.y;
    const gap = v - y;
    // Keep every bend in the space between devices. On narrow screens the text occupies the whole
    // row, so the cable runs down the edge of the paper until the next device has a free socket.
    const margin = Math.min(56, gap * .32);
    let d: string;
    if (mobile && (b.y - b.top > 72 || a.low - y > 56 || to === 'profile')) {
      const side = 8, r = Math.min(20, margin * .5);
      d = `M${x} ${y} V${y+margin-r} Q${x} ${y+margin} ${x-r} ${y+margin} H${side+r} Q${side} ${y+margin} ${side} ${y+margin+r}
        V${v-44-r} Q${side} ${v-44} ${side+r} ${v-44} H${u-r} Q${u} ${v-44} ${u} ${v-44+r} V${v}`;
    } else {
      let y1 = Math.max(y, a.low), y2 = Math.min(v, b.top);
      if (to === 'profile' || to === 'price' || to === 'plans' || to === 'apps') y2 = v;
      if (y2 <= y1) { y1 = y; y2 = v; }
      const mid = (y1 + y2) / 2;
      const bend = Math.min((y2 - y1) * .41, Math.abs(u - x) / 2, 80);
      const dir = Math.sign(u - x);
      d = `M${x} ${y} V${mid-bend} Q${x} ${mid} ${x+dir*bend} ${mid} H${u-dir*bend} Q${u} ${mid} ${u} ${mid+bend} V${v}`;
    }
    result.push({ from, to, d, start:[x,y], end:[u,v] });
  }
  join('hero', 'task');
  const cards = [...root.querySelectorAll<HTMLElement>('[data-agent]')];
  const task = anchor('task');
  if (task) {
    const x = task.x, y = task.bottom;
    for (const card of cards) {
      const id = card.dataset.agent!;
      const b = anchor(id)!;
      const selected = card.hasAttribute('data-chosen');
      const u = b.x, v = b.y;
      const multi = b.y > cards[0].getBoundingClientRect().top - rect.top + 10;
      const gap = rect.width / 2;
      const dest = multi ? (u < gap ? b.right : b.left) : u;
      const depth = multi ? (v + b.bottom) / 2 : v;
      const d = multi
        ? `M${x} ${y} C${x} ${y+30} ${gap} ${y+30} ${gap} ${y+48} V${depth-12} Q${gap} ${depth} ${dest} ${depth}`
        : `M${x} ${y} C${x} ${y+(v-y)*.65} ${u} ${v-(v-y)*.65} ${u} ${v}`;
      result.push({ from: 'task', to: id, branch: true, selected, d, start: [x,y], end: [dest, depth] });
      if (selected) {
        const c = anchor('console');
        if (c && mobile && b.low > b.bottom + 20) {
          const sx = u < gap ? b.left : b.right, sx2 = u < gap ? 8 : rect.width - 8;
          const sy = b.bottom - 24;
          result.push({from: id, to:'console', start:[sx,sy], end:[c.x,c.y],
            d: `M${sx} ${sy} Q${sx2} ${sy} ${sx2} ${sy+18} V${c.y-68} Q${sx2} ${c.y-42} ${u} ${c.y-42} T${c.x} ${c.y}`});
        } else join(id, 'console');
      }
    }
  }
  const chain = ['console', 'profile', 'machine', 'run', 'watch', 'preview', 'parallel', 'climb', 'race', 'apps', 'price', 'plans', 'start', 'footer']
    .filter(id => anchor(id));
  chain.slice(1).forEach((id, i) => join(chain[i], id));
  return result.sort((a, b) => Number(!!a.selected) - Number(!!b.selected));
}

function Socket({ at, reverse }: { at: number[]; reverse?: boolean }) {
  return <g className="ow-socket" transform={`translate(${at.join(' ')}) rotate(${reverse ? 180 : 0})`}>
    <rect x="-8" y="0" width="16" height="18" rx="4" fill="var(--iris-5)" />
    <rect x="-13" y="-2" width="26" height="11" rx="3" fill="var(--iris-8)" />
    <path d="M-5 12 h10 M-5 15 h10" fill="none" stroke="var(--iris-11)" />
    <rect x="-7" y="2" width="14" height="3" rx="1" fill="var(--amber-9)" />
  </g>;
}

export default function Circuit() {
  const ref = useRef<SVGSVGElement>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  useLayoutEffect(() => {
    const svg = ref.current!;
    const root = svg.closest<HTMLElement>('.ow')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const layout = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setRoutes(paths(root)));
    };
    const resize = new ResizeObserver(layout);
    resize.observe(root);
    root.querySelectorAll('[data-plug], [data-bay], .orbits, .plan-table').forEach(node => resize.observe(node));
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
      const id = event.target.closest<HTMLElement>('[data-device]')?.dataset.device;
      if (!id) return;
      // Wait for the selected agent's route to attach before sending the return light.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        svg.querySelectorAll<SVGGElement>(`[data-from="${id}"],[data-to="${id}"]`).forEach(group => {
          const path = group.querySelector<SVGPathElement>('.ow-reply')!;
          const start = group.dataset.from === id ? 36 : -1000;
          path.getAnimations().forEach(a => a.cancel());
          path.animate([{strokeDashoffset: start, opacity:1}, {strokeDashoffset:-964-start, opacity:1}, {strokeDashoffset: start, opacity:1}],
            {duration: 1250, easing:'ease-in-out'});
        });
      }));
    };
    window.addEventListener('scroll', scroll, {passive: true});
    root.addEventListener('click', flash);
    return () => {
      resize.disconnect(); changes.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', scroll);
      root.removeEventListener('click', flash);
    };
  }, []);
  useLayoutEffect(() => {
    const observer = new IntersectionObserver(items => items.forEach(item => item.target.toggleAttribute('data-lit', item.isIntersecting)));
    ref.current!.querySelectorAll('.ow-link').forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [routes]);
  return <svg ref={ref} aria-hidden="true" className="ow-circuit">
    {routes.map(({ from,to,d,start,end,branch,selected }) =>
      <g key={from + '-' + to} className="ow-link" data-from={from} data-to={to} data-branch={branch} data-active={selected}>
        <Wire d={d} />
        <path className="ow-reply" d={d} pathLength="1000" />
        {!branch && <><Socket at={start} /><Socket at={end} reverse /></>}
      </g>)}
  </svg>;
}
