// The page's wires: a bus of cables run between two parts of the page, with light travelling along each cable, cable ties
// across the bus, a rack unit with blinking lamps on its run and a plug at each end, as in the hall the hero painting shows.
// A route is a list of points as fractions of the wire's box, turning only at right angles; the bus is drawn in the box's
// own pixels, so its corners stay round and its cables keep their width at every size. The light runs only while the wire
// is on screen; reduced motion leaves it lit where it is (world.css stops every animation on this page).

export type WireRoute = {
  /** Points as [x, y] fractions of the box. Each step is horizontal or vertical. */
  pts: [number, number][];
  /** Where a rack unit sits, as fractions of the route's length. */
  nodes?: number[];
};
export type WireSpec = { wide: WireRoute; narrow?: WireRoute; strands?: number };

type P = { x: number; y: number };
const GAP = 6; // between cables
const RADIUS = 26; // of a corner, at the bus's centre line
const SPEED = 190; // px a second for the light
const PULSE = 30; // px of light
const TIE_EVERY = 72; // px between cable ties
const NARROW = 640; // below this width a wire takes its narrow route

const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const len = (a: P) => Math.hypot(a.x, a.y);
const unit = (a: P): P => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
const normal = (d: P): P => ({ x: -d.y, y: d.x });
const f = (n: number) => n.toFixed(1);

/** The route moved sideways by `off` px, corners kept square: one cable of the bus. */
function offset(pts: P[], off: number): { pts: P[]; turns: number[] } {
  const turns: number[] = [];
  const out = pts.map((p, i) => {
    const a = i > 0 ? unit(sub(p, pts[i - 1])) : undefined;
    const b = i < pts.length - 1 ? unit(sub(pts[i + 1], p)) : undefined;
    if (a && b && Math.abs(a.x * b.y - a.y * b.x) > 0.5) {
      const na = normal(a), nb = normal(b);
      turns.push(Math.sign(a.x * b.y - a.y * b.x));
      return { x: p.x + off * (na.x + nb.x), y: p.y + off * (na.y + nb.y) };
    }
    turns.push(0);
    const n = normal((a ?? b)!);
    return { x: p.x + off * n.x, y: p.y + off * n.y };
  });
  return { pts: out, turns };
}

/** A path through the points with each corner rounded; a cable on the inside of a turn takes the tighter radius. */
function rounded(pts: P[], turns: number[], off: number): string {
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = unit(sub(p, pts[i - 1])), b = unit(sub(pts[i + 1], p));
    if (!turns[i]) { d += ` L${f(p.x)} ${f(p.y)}`; continue; }
    const room = Math.min(len(sub(p, pts[i - 1])), len(sub(pts[i + 1], p))) / 2;
    const r = Math.max(4, Math.min(room, RADIUS - off * turns[i]));
    d += ` L${f(p.x - a.x * r)} ${f(p.y - a.y * r)} Q${f(p.x)} ${f(p.y)} ${f(p.x + b.x * r)} ${f(p.y + b.y * r)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${f(last.x)} ${f(last.y)}`;
}

/** The point and heading at a distance along the route. */
function along(pts: P[], at: number): { p: P; d: P } {
  let left = at;
  for (let i = 1; i < pts.length; i++) {
    const seg = sub(pts[i], pts[i - 1]), l = len(seg);
    if (left <= l || i === pts.length - 1) {
      const d = unit(seg), t = Math.min(l, Math.max(0, left));
      return { p: { x: pts[i - 1].x + d.x * t, y: pts[i - 1].y + d.y * t }, d };
    }
    left -= l;
  }
  return { p: pts[0], d: { x: 0, y: 1 } };
}

const total = (pts: P[]) => pts.slice(1).reduce((sum, p, i) => sum + len(sub(p, pts[i])), 0);

/** A rectangle centred on a point, `l` long along the heading and `w` across it. */
function box(p: P, d: P, l: number, w: number, cls: string, rx = 3) {
  const horizontal = Math.abs(d.x) > Math.abs(d.y);
  const wpx = horizontal ? l : w, hpx = horizontal ? w : l;
  return `<rect class="${cls}" x="${f(p.x - wpx / 2)}" y="${f(p.y - hpx / 2)}" width="${f(wpx)}" height="${f(hpx)}" rx="${rx}" />`;
}

/** The SVG inside a wire's box. */
export function drawWire(spec: WireSpec, width: number, height: number): string {
  const route = width < NARROW && spec.narrow ? spec.narrow : spec.wide;
  const n = spec.strands ?? 3;
  const centre = route.pts.map(([x, y]) => ({ x: x * width, y: y * height }));
  const bus = (n - 1) * GAP;
  const cables = Array.from({ length: n }, (_, k) => {
    const off = (k - (n - 1) / 2) * GAP;
    const { pts, turns } = offset(centre, off);
    return { d: rounded(pts, turns, off), length: total(pts) };
  });
  const parts: string[] = [];
  parts.push(...cables.map((c) => `<path class="wire-case" d="${c.d}" />`));
  // One warm cable in the bus, the colour of the hall's lamps; the rest in the painting's lilac.
  const warm = Math.min(n - 1, 1);
  parts.push(...cables.map((c, k) => `<path class="wire-core" data-k="${k === warm ? 2 : k % 2}" d="${c.d}" />`));
  parts.push(...cables.map((c) => `<path class="wire-shine" d="${c.d}" />`));
  // Light: about one pulse every 380 px, each cable at its own phase, the middle one running back.
  cables.forEach((c, k) => {
    const count = Math.max(1, Math.round(c.length / 380));
    const dash = (PULSE / c.length) * 1000, period = 1000 / count;
    const seconds = Math.max(2.4, c.length / SPEED);
    const style = `stroke-dasharray:${f(dash)} ${f(period - dash)};animation-duration:${f(seconds)}s;animation-delay:${f(-seconds * ((k * 0.37) % 1))}s`;
    parts.push(`<path class="wire-pulse" pathLength="1000"${k % 2 === 1 ? ' data-back=""' : ''} style="${style}" d="${c.d}" />`);
  });
  // Ties across the bus on its straight runs, clear of the corners, the plugs and the rack units.
  const length = total(centre);
  const nodes = (route.nodes ?? []).map((t) => t * length);
  for (let s = TIE_EVERY / 2 + 14; s < length - 20; s += TIE_EVERY) {
    if (nodes.some((at) => Math.abs(at - s) < 40)) continue;
    const near = centre.slice(1, -1).some((p) => len(sub(along(centre, s).p, p)) < RADIUS + 10);
    if (near) continue;
    const { p, d } = along(centre, s);
    parts.push(box(p, d, 3, bus + 9, 'wire-tie', 1.5));
  }
  // A rack unit: a box across the bus with three lamps.
  nodes.forEach((at, i) => {
    const { p, d } = along(centre, at);
    parts.push(box(p, d, 46, bus + 22, 'wire-node', 5));
    [-12, 0, 12].forEach((step, j) => {
      const q = { x: p.x + d.x * step, y: p.y + d.y * step };
      parts.push(`<circle class="wire-lamp" data-lamp="${(i + j) % 3}" cx="${f(q.x)}" cy="${f(q.y)}" r="2.4" />`);
    });
  });
  // A plug at each end.
  const start = along(centre, 4), end = along(centre, length - 4);
  parts.push(box(start.p, start.d, 8, bus + 10, 'wire-plug', 2), box(end.p, end.d, 8, bus + 10, 'wire-plug', 2));
  return parts.join('');
}

const drawn = new WeakSet<Element>();

/** Draw every wire on the page once, redraw it when its box changes size, and run its light only while it is on screen. */
export function mountWires(root: ParentNode = document) {
  const wires = [...root.querySelectorAll<HTMLElement>('[data-wire]')].filter((el) => !drawn.has(el));
  if (!wires.length) return;
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.toggleAttribute('data-run', entry.isIntersecting);
  }, { rootMargin: '120px 0px' });
  const sized = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target as HTMLElement;
      const svg = el.querySelector('svg');
      const { width, height } = entry.contentRect;
      if (!svg || !width || !height) continue;
      const key = `${Math.round(width)}x${Math.round(height)}`;
      if (el.dataset.drawn === key) continue;
      el.dataset.drawn = key;
      svg.setAttribute('viewBox', `0 0 ${f(width)} ${f(height)}`);
      svg.innerHTML = drawWire(JSON.parse(el.dataset.wire!), width, height);
    }
  });
  for (const el of wires) {
    drawn.add(el);
    sized.observe(el);
    seen.observe(el);
  }
}
