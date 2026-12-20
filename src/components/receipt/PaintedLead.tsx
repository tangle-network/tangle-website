import { useEffect, useRef } from 'react';

// Continue the foreground trestle in the painting's coordinates. The two
// crops have different exit points, but share the task's measured socket.
export default function PaintedLead() {
  const wire = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = wire.current!;
    const image = document.querySelector<HTMLElement>('.yard-sky')!;
    const ticket = svg.parentElement!.querySelector<HTMLElement>('.assignment')!;
    const draw = () => {
      const rect = image.getBoundingClientRect();
      const end = ticket.getBoundingClientRect();
      const space = svg.getBoundingClientRect();
      const mobile = matchMedia('(max-width: 719px)').matches;
      const scale = rect.width / (mobile ? 760 : 1654);
      const left = rect.left - space.left;
      const top = rect.top - space.top;
      const pt = (x: number, y: number) => (left + x * scale) + ',' + (top + y * scale);
      const jack = end.left - space.left;
      const y = end.top + end.height / 2 - space.top;
      // The phone painting is inset one socket-width. Its left trestle
      // curves down that margin and stays visible until it meets the task.
      const x = mobile ? Math.max(4, jack * .42) : Math.max(32, jack * .25);
      const bend = mobile ? Math.min(12, jack - x) : 36;
      const path = mobile
        ? 'M' + pt(97,399) + ' Q' + pt(52,410) + ' ' + pt(-5,418)
        : 'M' + pt(180,871) + ' Q' + pt(148,902) + ' ' + pt(126,930);
      const cable = path + ' C' + pt(mobile ? -52 : 26, mobile ? 434 : 1042) +
        ' ' + x + ',' + (y - 58) + ' ' + x + ',' + (y - bend) +
        ' Q' + x + ',' + y + ' ' + (x + bend) + ',' + y + ' H' + jack;
      svg.querySelectorAll('path').forEach(el => el.setAttribute('d', cable));
      svg.querySelector('circle')!.setAttribute('cx', String(jack));
      svg.querySelector('circle')!.setAttribute('cy', String(y));
      const fade = svg.querySelector<SVGLinearGradientElement>('#paint-fade')!;
      fade.setAttribute('y1', String(top + (mobile ? 399 : 871) * scale));
      fade.setAttribute('y2', String(top + (mobile ? 430 : 970) * scale));
    };
    draw();
    const changes = new ResizeObserver(draw);
    [image, ticket, svg.parentElement!, document.querySelector('.yard')!].forEach(node => changes.observe(node));
    return () => changes.disconnect();
  }, []);
  return <svg className="painted-lead" ref={wire} aria-hidden="true">
    <defs>
      <linearGradient id="paint-fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="white" stopOpacity="0"/><stop offset="1" stopColor="white"/>
      </linearGradient>
      <mask id="lead-entry" maskUnits="userSpaceOnUse" x="-100%" y="-2000" width="300%" height="4000">
        <rect x="-100%" y="-2000" width="300%" height="4000" fill="url(#paint-fade)" />
      </mask>
    </defs>
    <g className="sr-wire" mask="url(#lead-entry)" fill="none" strokeLinecap="round">
      <path className="lead-shadow" /><path className="lead-body"/><path className="lead-shine"/>
    </g>
    <circle r="4" />
  </svg>;
}
