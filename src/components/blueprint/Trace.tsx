import { Wire } from '@tangle-network/ui/story';

type Ends = { start: number; end: number };

function Conductors({ start, end }: Ends) {
  const side = Math.sign(end - start);
  return <svg viewBox="0 0 1200 144" preserveAspectRatio="none" data-circuit>
    {[-1, 0, 1].map(i => {
      const a = start * 1200 + 7*i, b = end * 1200 + 7*i, y = 72 - side * 7 * i;
      return <Wire variant="bundle" key={i} d={`M${a} 0V${y-14}q0 14 ${side*14} 14H${b-side*14}q${side*14} 0 ${side*14} 14V144`}
        flow={i === -1 ? 'off' : i === 0 ? 'forward' : 'reverse'} />;
    })}
    {[start, end].map((x, i) =>
      <g key={i} className="bp-plug" transform={`translate(${x * 1200} ${i ? 141 : 3})`}>
        <rect x="-16" y="-3" width="32" height="6" rx="1" />
        <path d="M-7-3V3 M0-3V3 M7-3V3" />
      </g>
    )}
  </svg>;
}

// At phone widths the cable clears the caption along the edge of the sheet.
export default function Trace({ start, end, label, className = '', narrow }: Ends & {
  label?: string; className?: string; narrow?: Ends;
}) {
  return <div className={`bp-bridge ${className}`} aria-hidden="true">
    <Conductors start={start} end={end} />
    {narrow && <Conductors {...narrow} />}
    {label && <span style={{left: `${(start+end)*50}%`}}>{label}</span>}
  </div>;
}
