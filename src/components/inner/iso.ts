// The isometric drawings on the inner pages, as SVG strings. x runs down to the right, y runs down to the left and z runs
// up. Colours are classes, painted in styles/inner.css under .iso.
type Point = [number, number, number];
const COS = Math.cos(Math.PI / 6);

/** Where a point of the room lands on the page. */
export const at = (x: number, y: number, z = 0): [number, number] => [(x - y) * COS, (x + y) * 0.5 - z];
/** The spot on the floor (z = -16) under a point of the page. */
export const under = (X: number, Y: number): [number, number] => { const d = X / COS, s = 2 * (Y - 16); return [(s + d) / 2, (s - d) / 2]; };

const points = (list: Point[]) => list.map((p) => at(...p).map((v) => v.toFixed(1)).join(',')).join(' ');
export const poly = (list: Point[], attrs = '') => `<polygon points="${points(list)}" ${attrs}/>`;
export const line = (list: Point[], attrs = '') => `<polyline points="${points(list)}" ${attrs}/>`;

/** A box: its corner nearest the back, then its width, depth and height. */
export const box = (x: number, y: number, z: number, w: number, d: number, h: number, tone = '') => `<g class="${tone}">${
  poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], 'class="left"')}${
  poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], 'class="right"')}${
  poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], 'class="top"')}</g>`;

const FACES = { top: [COS, 0.5, -COS, 0.5], left: [COS, 0.5, 0, 1], right: [COS, -0.5, 0, 1] };
/** The transform that lays flat artwork on one face of a box, from the point given. */
export const face = (side: keyof typeof FACES, [x, y, z]: Point) => {
  const [e, f] = at(x, y, z);
  return `matrix(${FACES[side].map((v) => v.toFixed(4)).join(' ')} ${e.toFixed(1)} ${f.toFixed(1)})`;
};
export const on = (side: keyof typeof FACES, point: Point, inner: string) => `<g transform="${face(side, point)}">${inner}</g>`;
export const text = (words: string, x: number, y: number, size: number, cls = '') => `<text x="${x}" y="${y}" font-size="${size}" class="${cls}">${words}</text>`;
export const image = (src: string, x: number, y: number, size: number) => `<image href="${src}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size}" height="${size}"/>`;
