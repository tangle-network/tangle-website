import { hash, sharpness } from '../kit';
import { N, type Aim } from './kit';

/* Six thousand marks on springs, drawn with WebGL and nothing else. A mark in flight is a short stroke; at rest it is a dot.
   Under the pointer the field opens like a map under a reading glass, so each dot can be told from its neighbours. */
const VERT = `#version 300 es
uniform highp sampler2D marks; // two texels a mark, so one plain draw call covers them all
uniform vec2 size; uniform vec4 glass; uniform float dot, grow;
out vec2 at; out float len, rad; out vec3 ink;
void main() {
  int i = gl_VertexID / 6, k = gl_VertexID % 6; ivec2 cell = ivec2(i % 200 * 2, i / 200); vec4 body = texelFetch(marks, cell, 0), look = texelFetch(marks, cell + ivec2(1, 0), 0);
  vec2 corner = vec2(k == 1 || k > 3 ? 1. : -1., k == 2 || k == 3 || k == 5 ? 1. : -1.);
  vec2 d = body.xy - glass.xy; float r = length(d), R = glass.z, m = 1., x = r / R;
  vec2 p = body.xy;
  if (glass.w > .001 && x < 1.) { float k = glass.w * grow; m = (k + 1.) / ((k * x + 1.) * (k * x + 1.)); p = glass.xy + d * (k + 1.) / (k * x + 1.); m = max(m, .82); }
  float v = length(body.zw), l = min(v * .034, 34.); vec2 u = v > 1. ? body.zw / v : vec2(1., 0.);
  rad = dot * look.w * m * mix(1., .72, min(1., l / 26.)); len = l;
  vec2 q = vec2(corner.x * (l * .5 + rad + 1.), corner.y * (rad + 1.));
  at = q; ink = look.xyz;
  vec2 s = p - u * l * .5 + u * q.x + vec2(-u.y, u.x) * q.y;
  gl_Position = vec4(s / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 at; in float len, rad; in vec3 ink; uniform vec3 dark, violet, pale; uniform float px; out vec4 o;
void main() {
  float d = length(vec2(max(abs(at.x) - len * .5, 0.), at.y)) - rad;
  float whole = clamp(.5 - d * px, 0., 1.), ring = whole * clamp(.5 + (d + max(rad * .36, .8)) * px, 0., 1.);
  float a = mix(ring, whole, ink.y) * ink.z;
  vec3 c = mix(pale, mix(dark, violet, ink.x), ink.y); o = vec4(c * a, a);
}`;

export interface Field { aim(next: Aim, slow?: boolean, still?: boolean): void; fade(keep: ((i: number) => boolean) | null): void; glass(at: [number, number] | null): void; big(i: number): void; at(i: number): [number, number]; near(x: number, y: number, reach: number): number; size(w: number, h: number): void; stop(): void; pause(on: boolean): void }
const STEP = 8;

export function makeField(canvas: HTMLCanvasElement, colours: { dark: number[]; violet: number[]; pale: number[] }, onFrame: () => void): Field | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true }), flat = gl ? null : canvas.getContext('2d'); if (!gl && !flat) return null;
  const px = new Float32Array(N), py = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N), tx = new Float32Array(N), ty = new Float32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), wait = new Float32Array(N).fill(-1);
  const hue = new Float32Array(N), full = new Float32Array(N), show = new Float32Array(N).fill(1), pop = new Float32Array(N), mark = new Uint8Array(N), next = new Uint8Array(N), keep = new Float32Array(N).fill(1), pace = Float32Array.from({ length: N }, (_, i) => 5.2 + 4.6 * hash(i * 29 + 3));
  const out = new Float32Array(N * STEP), dpr = sharpness();
  const grow = 1.2; let w = 1, h = 1, r = 2, frame = 0, last = 0, born = false, paused = false, chosen = -1, force = 0, want = 0, gx = -999, gy = -999;

  let set: { size: WebGLUniformLocation | null; glass: WebGLUniformLocation | null; dot: WebGLUniformLocation | null; grow: WebGLUniformLocation | null } | null = null;
  const ready = (gl: WebGL2RenderingContext) => {
    const shader = (kind: number, text: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); return s; };
    const program = gl.createProgram()!; gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(program); gl.useProgram(program);
    const u = (name: string) => gl.getUniformLocation(program, name); set = { size: u('size'), glass: u('glass'), dot: u('dot'), grow: u('grow') };
    gl.uniform3fv(u('dark'), colours.dark); gl.uniform3fv(u('violet'), colours.violet); gl.uniform3fv(u('pale'), colours.pale); gl.uniform1f(u('px'), dpr);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 400, N / 200); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  };
  if (gl) { ready(gl); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); set = null; }); canvas.addEventListener('webglcontextrestored', () => { ready(gl); draw(); }); }

  const reach = () => (w > 500 ? 64 : 48), css = (c: number[]) => `rgb(${c.map((n) => Math.round(n * 255)).join(' ')})`;
  /** Without WebGL: one path for each colour, no strokes in flight. */
  const plain = (c: CanvasRenderingContext2D) => {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    for (const [m, colour] of [[2, colours.violet], [1, colours.dark], [0, colours.pale]] as const) for (const clear of [false, true]) {
      c.beginPath(); for (let i = 0; i < N; i++) if (mark[i] === m && (show[i] > .5) === clear) { const [x, y] = seen(i), s = r * (1 + pop[i]) - (m ? 0 : .5); c.moveTo(x + s, y); c.arc(x, y, s, 0, 7); }
      c.globalAlpha = clear ? 1 : .1; c.fillStyle = c.strokeStyle = css(colour); if (m) c.fill(); else c.stroke();
    }
  };
  function draw() {
    if (flat) plain(flat); else if (gl && set) {
      for (let i = 0, o = 0; i < N; i++, o += STEP) { out[o] = px[i]; out[o + 1] = py[i]; out[o + 2] = vx[i]; out[o + 3] = vy[i]; out[o + 4] = hue[i]; out[o + 5] = full[i]; out[o + 6] = show[i]; out[o + 7] = 1 + pop[i]; }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 400, N / 200, gl.RGBA, gl.FLOAT, out);
      gl.uniform2f(set.size, w, h); gl.uniform4f(set.glass, gx, gy, reach(), force); gl.uniform1f(set.dot, r); gl.uniform1f(set.grow, grow); gl.drawArrays(gl.TRIANGLES, 0, 6 * N);
    }
    onFrame();
  }
  const settle = (i: number) => { px[i] = tx[i] = nx[i]; py[i] = ty[i] = ny[i]; vx[i] = vy[i] = pop[i] = 0; wait[i] = -1; mark[i] = next[i]; hue[i] = mark[i] === 2 ? 1 : 0; full[i] = mark[i] ? 1 : 0; show[i] = keep[i]; };
  const step = (now: number) => {
    frame = 0; const dt = Math.max(0, Math.min(.034, (now - last) / 1000 || .016)); last = now; let busy = Math.abs(force - want) > .004;
    force += (want - force) * (1 - Math.exp(-dt * 16)); if (!busy) force = want;
    const soft = 1 - Math.exp(-dt * 9), fall = Math.exp(-dt * 5);
    for (let i = 0; i < N; i++) {
      if (wait[i] >= 0) { busy = true; if ((wait[i] -= dt) < 0) { wait[i] = -1; const dx = nx[i] - tx[i], dy = ny[i] - ty[i], far = Math.hypot(dx, dy); if (far > 26) { const s = (hash(i * 71) - .5) * pace[i] * .9; vx[i] -= dy * s; vy[i] += dx * s; } tx[i] = nx[i]; ty[i] = ny[i]; if (mark[i] !== next[i]) { mark[i] = next[i]; pop[i] = .9; } } }
      const a = pace[i], e = Math.exp(-a * dt), fx = px[i] - tx[i], fy = py[i] - ty[i], cx = (vx[i] + a * fx) * dt, cy = (vy[i] + a * fy) * dt;
      px[i] = tx[i] + (fx + cx) * e; py[i] = ty[i] + (fy + cy) * e; vx[i] = (vx[i] - a * cx) * e; vy[i] = (vy[i] - a * cy) * e;
      const th = mark[i] === 2 ? 1 : 0, tf = mark[i] ? 1 : 0; hue[i] += (th - hue[i]) * soft; full[i] += (tf - full[i]) * soft; show[i] += (keep[i] - show[i]) * soft; const tp = i === chosen ? 1.6 : 0; pop[i] = tp + (pop[i] - tp) * fall;
      if (!busy && (Math.abs(vx[i]) + Math.abs(vy[i]) > .8 || Math.abs(fx) + Math.abs(fy) > .08 || Math.abs(th - hue[i]) > .01 || Math.abs(keep[i] - show[i]) > .01 || Math.abs(tf - full[i]) > .01 || Math.abs(pop[i] - tp) > .01)) busy = true;
    }
    draw(); if (busy && !paused) frame = requestAnimationFrame(step);
  };
  const wake = () => { if (!frame && !paused && born) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const seen = (i: number): [number, number] => { const dx = px[i] - gx, dy = py[i] - gy, x = Math.hypot(dx, dy) / reach(); if (force < .001 || x >= 1) return [px[i], py[i]]; const k = force * grow, f = (k + 1) / (k * x + 1); return [gx + dx * f, gy + dy * f]; };

  return {
    aim(t, slow = false, still = false) {
      r = t.r; const spread = slow ? .42 : .07;
      for (let i = 0; i < N; i++) { nx[i] = t.x[i]; ny[i] = t.y[i]; next[i] = t.mark[i]; if (still || !born) settle(i); else if (nx[i] !== tx[i] || ny[i] !== ty[i] || next[i] !== mark[i]) wait[i] = hash(i * 7 + 1) * spread; }
      if (still || !born) { born = true; draw(); } wake();
    },
    fade(f) { for (let i = 0; i < N; i++) keep[i] = !f || f(i) ? 1 : .1; wake(); },
    glass(p) { if (p) { [gx, gy] = p; want = 1; } else want = 0; if (born && !frame) wake(); },
    big(i) { chosen = i; wake(); },
    at: seen,
    near(x, y, reach) { let best = -1, d = reach * reach; for (let i = 0; i < N; i++) { const a = (px[i] - x) ** 2 + (py[i] - y) ** 2; if (a < d) { d = a; best = i; } } return best; },
    size(nw, nh) { w = nw; h = nh; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
    pause(on) { paused = on; if (on) { cancelAnimationFrame(frame); frame = 0; } else wake(); },
    stop() { cancelAnimationFrame(frame); paused = true; },
  };
}
