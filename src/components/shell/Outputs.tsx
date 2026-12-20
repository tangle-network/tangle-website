import { useRef, useState, type PointerEvent } from 'react';
import { Terminal } from 'lucide-react';

type Destination = {id: string; name: string; sandbox?: string; answer?: string; score: string};
type Bend = {x: number; y: number};

type OutputProps = {
  destinations: Destination[];
  answerLabel?: string;
  running: boolean;
  disabled: boolean;
  onInspect: (id: string) => void;
};

export default function Outputs({destinations, answerLabel, running, disabled, onInspect}: OutputProps) {
  const [bends, setBends] = useState<Record<string,Bend>>({});
  const press = useRef<{x: number; y: number; dragged: boolean} | null>(null);
  function stretch(event: PointerEvent<SVGPathElement>, id: string) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !press.current) return;
    if (Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y) > 4) press.current.dragged = true;
    const canvas = event.currentTarget.ownerSVGElement;
    const ctm = canvas?.getScreenCTM();
    if (!canvas || !ctm) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(ctm.inverse());
    setBends(previous => ({...previous,[id]:{x:Math.min(98, Math.max(2, point.x)), y:Math.min(65, Math.max(-20, point.y))}}));
  }
  return <div className="conductor-outputs" data-running={running}>
    <svg className="conductor-wires" viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true">
      {destinations.map(({id},i) => {
        const end = (i + .5) * 100 / destinations.length;
        const middle = bends[id];
        const d = middle
          ? `M50 0 C50 14 ${middle.x} ${middle.y} ${middle.x} ${middle.y} S${end} 24 ${end} 38`
          : `M50 0 C50 20 ${end} 18 ${end} 38`;
        return <g key={id} className={'conductor-wire wire-' + i}>
          <path className="wire-trace" d={d} vectorEffect="non-scaling-stroke"/>
          {running && <path className="wire-signal" d={d} pathLength="100" vectorEffect="non-scaling-stroke" />}
          <path className="wire-hit" d={d} vectorEffect="non-scaling-stroke" onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return;
              press.current = {x: event.clientX, y: event.clientY, dragged: false};
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerUp={() => {
              if (press.current && !press.current.dragged && !disabled) onInspect(id);
              press.current = null;
            }}
            onPointerMove={event => stretch(event,id)} onLostPointerCapture={() => setBends(previous => {
              const next = {...previous};delete next[id];return next;
            })}/>
        </g>;
      })}
    </svg>
    <div className="conductor-destinations" style={{gridTemplateColumns:`repeat(${destinations.length},minmax(0,1fr))`}}>
      {destinations.map((destination,i) =>
        <button className={'conductor-destination wire-' + i} key={destination.id}
          type="button" disabled={disabled} onClick={() => onInspect(destination.id)}
          aria-label={(destination.sandbox ? 'Inspect ' : 'Set up ') + destination.name + ' sandbox'}
          title={destination.sandbox ?? destination.name}>
        <span className="conductor-terminal-title"><Terminal size={13} aria-hidden="true"/><strong>{destination.name}</strong></span>
        <span className="conductor-output-label">{answerLabel ?? 'Task'}</span>
        <samp className="conductor-answer" title={destination.answer}>{destination.answer ? '› ' + destination.answer : '—'}</samp>
        <span className="conductor-output-value">{destination.score}</span>
        <small>{destination.sandbox ?? 'Planned sandbox'}</small>
      </button>)}
    </div>
  </div>;
}
