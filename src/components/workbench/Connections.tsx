import { useEffect, useRef, useState } from 'react';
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

export function PatchBay({ selected, count, choose }: { selected: number; count: number; choose: (index: number) => void }) {
  const { ref, width, height } = useSize();
  const columns = width < 730 ? 3 : count;
  return <svg ref={ref} data-circuit="" className="wb-fan" aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    {Array.from({ length: count }, (_, i) => {
      const dx = (i - (count - 1) / 2);
      const x = (i % columns + .5) * (width + 10) / columns - 5 + (columns < count ? (i >= columns ? 6 : -6) : 0);
      const plug = width / 2 + dx * 13;
      const d = `M${x} 0 C${x} ${height * .76}, ${plug} ${height * .24}, ${plug} ${height}`;
      return <g key={i} data-selected={i === selected}>
        <Wire d={d} flow={i === selected ? 'both' : 'forward'} onClick={() => choose(i)} />
        <circle cx={plug} cy={height - 3} r="3" fill="currentColor" />
      </g>;
    })}
  </svg>;
}
