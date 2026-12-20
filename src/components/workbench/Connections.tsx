import { useEffect, useRef, useState, type RefObject } from 'react';
import { Wire } from '@tangle-network/ui/story';
import { layout } from '../world/wire';

// Size each bundle to the gap between two actual editor panes. Positions stay in CSS pixels.
function useSize() {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 900, height: 100 });
  useEffect(() => {
    if (!ref.current) return;
    const resize = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) setSize({ width, height });
    });
    resize.observe(ref.current);
    return () => resize.disconnect();
  }, []);
  return { ref, ...size };
}

export function Bundle({ from, to }: { from: number; to: number }) {
  const { ref, width, height } = useSize();
  const { paths, start, end } = layout(width, height, from, to, 3);
  return <svg ref={ref} data-circuit="" className="wb-bundle" aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    {paths.map((d, i) => <Wire key={i} d={d} variant="bundle" flow={i === 1 ? 'reverse' : 'forward'} />)}
    {[start, end].map((x, i) => <g key={i} transform={`translate(${x} ${height * i}) rotate(${180 * i})`}>
      <rect x="-13" width="26" height="10" rx="2" fill="var(--iris-7)" />
      <rect x="-16" width="32" height="5" rx="1" fill="var(--iris-5)" />
      {[-6, 0, 6].map(dx => <rect key={dx} x={dx - 1} width="2" height="4" fill="var(--iris-11)" />)}
    </g>)}
  </svg>;
}

type Tabs = RefObject<HTMLDivElement | null>;

export function PatchBay({ selected, count, choose, tabs }: {
  selected: number; count: number; choose: (index: number) => void; tabs: Tabs;
}) {
  const { ref, width, height } = useSize();
  // On a phone the first row's leads turn into the gaps alongside the second row.
  // Measure the real cards so wrapped labels, zoom and text preferences keep their sockets.
  const [sockets, setSockets] = useState<{ x: number; y: number; left: number; gap: number }[]>([]);
  useEffect(() => {
    const bar = tabs.current;
    if (!bar) return;
    const resize = new ResizeObserver(() => {
      const row = bar.getBoundingClientRect();
      const style = getComputedStyle(bar);
      setSockets(Array.from(bar.children, button => {
        const box = button.getBoundingClientRect();
        return { x: box.left + box.width / 2 - row.left, y: box.bottom - row.bottom,
          left: box.left - row.left - parseFloat(style.columnGap) / 2, gap: parseFloat(style.rowGap) };
      }));
    });
    resize.observe(bar);
    return () => resize.disconnect();
  }, [tabs]);
  const paired = sockets[0]?.y < -1;
  return <svg ref={ref} data-circuit="" className="wb-fan" aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    {Array.from({ length: count }, (_, i) => {
      const socket = sockets[i];
      const upper = paired && socket?.y < -1;
      const slot = paired ? (i % (count / 2)) * 2 + (upper ? 0 : 1) : i;
      const plug = width / 2 + (slot - (count - 1) / 2) * 13;
      const x = upper ? socket.left : socket?.x ?? (i + .5) * width / count;
      const start = upper
        ? `M${socket.x} ${socket.y} q0 ${socket.gap / 2} -12 ${socket.gap / 2} H${x + 12} q-12 0 -12 12 V0`
        : `M${x} 0`;
      const d = `${start} C${x} ${height * .76}, ${plug} ${height * .24}, ${plug} ${height}`;
      return <g key={i} data-selected={i === selected}>
        <Wire d={d} flow={i === selected ? 'both' : 'forward'} onClick={() => choose(i)} />
        <circle cx={plug} cy={height - 3} r="3" fill="currentColor" />
      </g>;
    })}
  </svg>;
}
