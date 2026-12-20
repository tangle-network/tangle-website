import { Wire } from '@tangle-network/ui/story';

const strands = [-7, 0, 7];
const rail = 0.055;

function Port({ x, bottom = false }: { x: number; bottom?: boolean }) {
  return (
    <g transform={'translate(' + x + ' ' + (bottom ? 128 : 0) + ') rotate(' + (bottom ? 180 : 0) + ')'}>
      <rect className="al-tie" x="-14" y="-2" width="28" height="13" rx="3" />
      <rect className="al-socket" x="-19" y="-3" width="38" height="9" rx="3" />
      {strands.map(dx => <rect className="al-pin" key={dx} x={dx - 1.5} y="0" width="3" height="3.5" />)}
    </g>
  );
}

function bend(x: number, y: number, dx: number) {
  if (x === y) return 'M' + (x + dx) + ' 0 V128';
  const direction = Math.sign(y - x);
  const radius = Math.min(Math.abs(y - x) / 3, 38);
  const mid = 64 - dx * direction;
  return 'M' + (x + dx) + ' 0 V' + (64 - radius) +
    ' Q' + (x + dx) + ' ' + mid + ' ' + (x + radius * direction) + ' ' + mid +
    ' H' + (y - radius * direction) + ' Q' + (y + dx) + ' ' + mid + ' ' + (y + dx) + ' ' + (64 + radius) + ' V128';
}

type Props = { from: number; to: number; className?: string; continueOnPhone?: boolean };

export function Circuit({ from, to, className = '', continueOnPhone }: Props) {
  const bank = className === 'al-crossing';
  // At tablet widths the bank is stacked but the editors still alternate.
  const sizes = bank ? [1200, 840, 360] : [1200, 360];
  return (
    <div className={'al-gap ' + className} aria-hidden="true">
      {sizes.map(width => {
        const phone = width < 600;
        const aisle = bank && width < 1200;
        const x = width * (aisle ? 184 / 360 : phone ? (from > .5 ? .78 : .22) : from);
        const end = continueOnPhone ? rail : .22;
        const y = width * (phone && to !== .5 ? (to > .5 ? 1 - end : end) : to);
        return (
          <svg className={phone ? 'narrow' : width === 840 ? 'tablet' : 'wide'} data-circuit=""
            key={width} viewBox={'0 0 ' + width + ' 128'} preserveAspectRatio="none">
            {strands.map(dx =>
              <Wire key={dx} d={bend(x, y, dx)} variant="bundle" className={!dx ? 'al-trace' : undefined} pathLength={!dx ? 900 : undefined} />
            )}
            {Math.abs(y - x) > 130 && <g transform={'translate(' + ((x + y) / 2) + ' 64)'}>
              {[-14, 14].map(dx => <rect key={dx} className="al-tie" x={dx} y="-13" width="5" height="26" rx="2" />)}
              <circle className="al-jewel" cx="2" cy="0" r="5" />
            </g>}
            <Port x={x} />
            {(!phone || !continueOnPhone) && <Port x={y} bottom />}
          </svg>
        );
      })}
    </div>
  );
}

// On a stacked layout the words come between one editor and the next.
// Continue down their outer edge to plug into the window itself.
export function Rail({ right = false }: { right?: boolean }) {
  return (
    <svg className="al-rail" aria-hidden="true" data-circuit="" viewBox="0 0 360 128" preserveAspectRatio="none">
      {strands.map(dx => {
        const x = 360 * (right ? 1 - rail : rail) + dx;
        return <Wire key={dx} d={'M' + x + ' 0 V128'} variant="bundle" pathLength={360} className={!dx ? 'al-trace' : undefined} />;
      })}
    </svg>
  );
}
