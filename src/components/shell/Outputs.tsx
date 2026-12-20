import { useState, type PointerEvent } from 'react';
import { Terminal } from 'lucide-react';

type Destination = {id: string; name: string; sandbox?: string; score: string};
type Bend = {x: number; y: number};

export default function Outputs({destinations}: {destinations: Destination[]}) {
  const [bends, setBends] = useState<Record<string,Bend>>({});
  function stretch(event: PointerEvent<SVGPathElement>, id: string) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const canvas = event.currentTarget.ownerSVGElement;
    const ctm = canvas?.getScreenCTM();
    if (!canvas || !ctm) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(ctm.inverse());
    setBends(previous => ({...previous,[id]:{x:Math.min(98, Math.max(2, point.x)), y:Math.min(65, Math.max(-20, point.y))}}));
  }
  return <div className="conductor-outputs">
    <svg className="conductor-wires" viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true">
      {destinations.map(({id},i) => {
        const end = (i + .5) * 100 / destinations.length;
        const middle = bends[id] ?? { x:(50 + end)/2, y:19 };
        const d = `M50 0 C50 13 ${middle.x} ${middle.y - 5} ${middle.x} ${middle.y} S${end} 23 ${end} 38`;
        return <g key={id} className={'conductor-wire wire-' + i}>
          <path className="wire-trace" d={d} vectorEffect="non-scaling-stroke"/>
          <path className="wire-hit" d={d} vectorEffect="non-scaling-stroke" onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={event => stretch(event,id)} onLostPointerCapture={() => setBends(previous => {
              const next = {...previous};delete next[id];return next;
            })}/>
        </g>;
      })}
    </svg>
    <div className="conductor-destinations" style={{gridTemplateColumns:`repeat(${destinations.length},minmax(0,1fr))`}}>
      {destinations.map((destination,i) => <div className={'conductor-destination wire-' + i} key={destination.id} title={destination.sandbox ?? destination.name}>
        <div className="conductor-terminal-title"><Terminal size={13} aria-hidden="true"/><strong>{destination.name}</strong></div>
        <div className="conductor-output-value">{destination.score}</div>
        <small>{destination.sandbox ? destination.sandbox.replace('sandbox-', 'sbx · ') : 'Planned sandbox'}</small>
      </div>)}
    </div>
  </div>;
}
