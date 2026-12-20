import { Wire } from '@tangle-network/ui/story';

// Endpoints are fractions of the two objects' shared width. The trace takes up
// the gap, so it can never be painted over copy as a heading wraps.
export default function Trace({ start = .25, end = .75, label, className = '' }: {
  start?: number; end?: number; label?: string; className?: string;
}) {
  const side = Math.sign(end - start);
  return <div className={`bp-bridge ${className}`} aria-hidden="true">
    <svg viewBox="0 0 1200 144" preserveAspectRatio="none" data-circuit>
      {[-1, 0, 1].map(i => {
        const a = start * 1200 + 7*i, b = end * 1200 + 7*i, y = 72 - side * 7 * i;
        return <Wire key={i} d={`M${a} 0V${y-14}q0 14 ${side*14} 14H${b-side*14}q${side*14} 0 ${side*14} 14V144`}
          flow={i === -1 ? 'off' : i === 0 ? 'forward' : 'reverse'} />;
      })}
    </svg>
    {label && <span style={{left: `${(start+end)*50}%`}}>{label}</span>}
  </div>;
}
