import { useEffect, useRef, useState } from 'react';
import { Wire } from '@tangle-network/ui/story';

type Link = { id: string; path: string };

// The endpoints belong to the content, so longer tasks, wrapping cards and the
// phone layout all move the plugs with the object they connect.
export default function Connections({ active, chain, rack, onPick }: {
  active?: string;
  chain?: boolean;
  rack?: boolean;
  onPick?: (id: string) => void;
}) {
  const layer = useRef<SVGSVGElement>(null);
  const [links, setLinks] = useState<Link[]>([]);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const svg = layer.current!;
    const root = svg.parentElement!;
    const draw = () => {
      const { left, top, width } = root.getBoundingClientRect();
      const sockets = Array.from(root.querySelectorAll<HTMLElement>('[data-socket]'));
      const nodes = sockets.map(node => node.getBoundingClientRect());
      const end = nodes.at(-1)!;
      const paths = nodes.slice(0, -1).map((a, i) => {
        const b = chain ? nodes[i + 1] : end;
        const space = (i - (nodes.length - 2) / 2) * 8;
        const right = a.right <= b.left;
        const side = right || b.right <= a.left;
        let path: string;
        if (side) {
          const x = (right ? a.right : a.left) - left;
          const u = (right ? b.left : b.right) - left;
          const y = a.top - top + a.height * (chain ? .8 : .5);
          const v = b.top - top + b.height * (chain ? .2 : .5) + (chain ? 0 : space);
          const reach = (u - x) * .57;
          path = `M ${x} ${y} C ${x + reach} ${y}, ${u - reach} ${v}, ${u} ${v}`;
        } else if (rack) {
          // The narrow rack has two columns. Run each lead through its central
          // aisle so the active wire is visible for the full length of the rack.
          const side = a.left < b.left + b.width / 2 ? -1 : 1;
          const x = (side < 0 ? a.right : a.left) - left;
          const y = a.top + a.height / 2 - top;
          const rail = width / 2 + side * (3 + Math.floor(i / 2) * 5);
          const port = width / 2 + side * (8 + Math.floor(i / 2) * 14);
          const v = b.top - top;
          path = `M ${x} ${y} Q ${rail} ${y} ${rail} ${y + 15} V ${v - 62} C ${rail} ${v - 24}, ${port} ${v - 36}, ${port} ${v}`;
        } else {
          const x = a.left - left + a.width * (chain ? .72 : .5);
          const y = a.bottom - top;
          const u = b.left - left + b.width * (chain ? .88 : .5) + (chain ? 0 : space);
          const v = b.top - top;
          const reach = (v - y) * .6;
          path = `M ${x} ${y} C ${x} ${y + reach}, ${u} ${v - reach}, ${u} ${v}`;
        }
        return { id: sockets[i].dataset.socket!, path };
      });
      setLinks(paths);
    };
    const resize = new ResizeObserver(draw);
    resize.observe(root);
    root.querySelectorAll('[data-socket]').forEach(node => resize.observe(node));
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(root);
    draw();
    return () => { resize.disconnect(); observer.disconnect(); };
  }, [active, chain, rack]);
  return <svg ref={layer} className="connections" aria-hidden="true">
    {links.map(({ id, path }) => (
      <Wire key={id} d={path} data-live={chain || id === active} flow={chain || id === active ? 'both' : 'off'}
        still={!visible} onClick={onPick && (() => onPick(id))} />
    ))}
  </svg>;
}
