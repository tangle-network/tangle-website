import { Wire } from '@tangle-network/ui/story';

// A fixed viewBox across the gap, with separate phone routing so the conductors stay
// distinct at touch widths. The outer two carry regular pulses, the centre follows scroll.
export function Circuit({ from, to, className = '' }: { from: number; to: number; className?: string }) {
  return (
    <div className={'al-gap ' + className} aria-hidden="true">
      {[1200, 360].map(width => {
        const phone = width < 600;
        const x = width * (phone ? (from > .5 ? .78 : .22) : from);
        const y = width * (phone ? (to > .5 ? .78 : .22) : to);
        const direction = Math.sign(y - x);
        const radius = Math.min(Math.abs(y - x) / 3, 38);
        return (
          <svg className={phone ? 'narrow' : 'wide'} data-circuit="" key={width} viewBox={'0 0 ' + width + ' 128'} preserveAspectRatio="none">
            {[-1, 0, 1].map(i => {
              const dx = i * 7;
              const mid = 64 - dx * direction;
              const d = 'M' + (x + dx) + ' 0 V' + (64 - radius) + ' Q' + (x + dx) + ' ' + mid + ' ' + (x + radius * direction) + ' ' + mid
                + ' H' + (y - radius * direction) + ' Q' + (y + dx) + ' ' + mid + ' ' + (y + dx) + ' ' + (64 + radius) + ' V128';
              return <Wire key={i} d={d} variant="bundle" className={i === 0 ? 'al-trace' : undefined} />;
            })}
            {Math.abs(y - x) > 130 && <g transform={'translate(' + ((x + y) / 2) + ' 64)'}>
              {[-14, 14].map(dx => <rect key={dx} className="al-tie" x={dx} y="-13" width="5" height="26" rx="2" />)}
              <circle className="al-jewel" cx="2" cy="0" r="5" />
            </g>}
            {[x, y].map((cx, i) =>
              <g key={i} transform={'translate(' + cx + ' ' + (128 * i) + ') rotate(' + (i * 180) + ')'}>
                <rect className="al-tie" x="-14" y="-2" width="28" height="13" rx="3" />
                <rect className="al-socket" x="-19" y="-3" width="38" height="9" rx="3" />
                {[0, 1, 2].map(pin => <rect className="al-pin" key={pin} x={pin * 7 - 8.5} y="0" width="3" height="3.5" />)}
              </g>
            )}
          </svg>
        );
      })}
    </div>
  );
}
