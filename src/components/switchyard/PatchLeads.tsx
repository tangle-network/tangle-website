import { useEffect, useRef, useState } from 'react';
import { Wire } from '@tangle-network/ui/story';

type Edge = 'left' | 'right' | 'top' | 'bottom';
type Jack = [string, Edge, number];
type Connection = { from: Jack; to: Jack; lit?: boolean; strands?: number; onSelect?: () => void };

// Measure ports in the same coordinate space as the leads. Changing the agent, a
// font loading or a phone rotating can all move a socket without a page reload.
export default function PatchLeads({ cables }: { cables: Connection[] }) {
  const svg = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<{ d: string; lit?: boolean; onSelect?: () => void }[]>([]);

  useEffect(() => {
    const board = svg.current!.parentElement!;
    let frame = 0;
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(route);
    }
    const observer = new ResizeObserver(schedule);
    const small = window.matchMedia('(max-width: 1000px)');
    const socket = (id: string) => board.querySelector<HTMLElement>(`[data-jack="${id}"]`)!;
    function route() {
      const origin = board.getBoundingClientRect();
      function locate([id, edge, fraction]: Jack, index: number) {
        const rect = socket(id).getBoundingClientRect();
        let side = edge;
        if (small.matches && (edge === 'left' || edge === 'right')) {
          side = index === 0 ? 'bottom' : 'top';
          fraction = index === 0 ? .66 : .91;
        }
        const vertical = side === 'top' || side === 'bottom';
        const x = rect.left - origin.left + rect.width * (vertical ? fraction : Number(side === 'right'));
        const y = rect.top - origin.top + rect.height * (vertical ? Number(side === 'bottom') : fraction);
        return { x, y, vertical };
      }
      setPaths(cables.flatMap(({ from, to, lit, onSelect, strands = 1 }) => {
        const a = locate(from, 0), b = locate(to, 1);
        return Array.from({ length: strands }, (_, i) => {
          const offset = (i - (strands - 1) / 2) * 7;
          const x = a.x + (a.vertical ? offset : 0), y = a.y + (a.vertical ? 0 : offset);
          const u = b.x + (b.vertical ? offset : 0), v = b.y + (b.vertical ? 0 : offset);
          const bend = a.vertical
            ? `${x} ${y + (v-y)*0.66} ${u} ${v - (v-y)*0.66}`
            : `${x + (u-x)*0.8} ${y} ${u - (u-x)*0.8} ${v}`;
          return { d: `M${x} ${y} C${bend} ${u} ${v}`, lit, onSelect };
        });
      }));
    }
    observer.observe(board);
    board.querySelectorAll('[data-jack]').forEach(el => observer.observe(el));
    small.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      small.removeEventListener('change', schedule);
    };
  }, [cables]);

  return <svg ref={svg} className="patch-leads" aria-hidden="true">
    {paths.map(({d,lit,onSelect}, i) => <Wire key={i} onClick={onSelect} d={d} className={lit ? 'energized' : ''}
      flow={lit ? 'forward' : i % 2 ? 'reverse' : 'forward'} />)}
  </svg>;
}

