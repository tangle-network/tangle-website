// The drawings on /security/: where Tangle keeps things, with the two servers that lack disk encryption marked, and what
// stands between two sandboxes on one machine. `part` names the short text under the drawing that a part belongs to.
import { box, on, poly, text } from './iso';

const part = (name: string, inner: string) => `<g class="part" data-part="${name}">${inner}</g>`;
const server = (x: number) => box(x, 286, 0, 140, 132, 140) + on('left', [x + 13, 418, 106], text('server', 0, 0, 25))
  + on('left', [x + 7, 418, 90], `<rect width="126" height="64" class="open"/>${text('disk not', 7, 26, 23.5)}${text('encrypted', 7, 52, 23.5)}`);

export const services = poly([[0, 0, 0], [600, 0, 0], [600, 500, 0], [0, 500, 0]], 'class="floor"')
  + part('rest', box(40, 30, 0, 160, 160, 180) + on('left', [57, 190, 144], text('store', 0, 0, 30))
    + on('left', [82, 190, 74], '<path d="M22 0v-12a16 16 0 0 1 32 0v12" class="shackle"/><rect x="10" width="56" height="42" class="lock"/>'))
  + part('backups', [0, 66, 132].map((z) => box(380, 30, z, 140, 140, 56, 'soft')).join('') + on('left', [392, 170, 151], text('backups', 0, 0, 28)))
  + part('door', box(40, 440, 0, 34, 34, 150) + box(214, 440, 0, 34, 34, 150) + box(40, 440, 150, 208, 34, 44) + on('left', [94, 474, 163], text('sign in', 0, 0, 30)))
  + part('open', server(286) + server(450))
  + part('way', box(118, 480, 0, 54, 210, 54) + on('right', [172, 672, 16], text('TLS', 0, 0, 34)));

const host = (words: string) => box(0, 0, 0, 400, 190, 40) + on('left', [16, 190, 12], text(words, 0, 0, 23));
const room = (x: number, words: string) => box(x, 24, 84, 164, 142, 104) + on('left', [x + 15, 166, 156], text(words, 0, 0, 24));
const kernel = (x: number, width: number, words: string) => box(x, 12, 40, width, 166, 44, 'kernel') + on('left', [x + 14, 178, 54], text(words, 0, 0, 23, 'light'));

/** Two virtual machines: a kernel under each. */
export const machines = host('one host') + kernel(10, 184, 'own kernel') + room(20, 'sandbox') + kernel(206, 184, 'own kernel') + room(216, 'sandbox');
/** Two containers: one kernel under both. */
export const containers = host('one host') + kernel(10, 380, 'the host’s kernel, shared') + room(20, 'sandbox') + room(216, 'sandbox');
