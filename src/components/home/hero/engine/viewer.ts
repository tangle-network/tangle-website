/** Turns and ages a rendered engine. Each frame is an AVIF whose alpha channel holds depth, so the shader can move the surface between two rendered angles instead of fading one into the other. */
import { wrap } from '../kit';
import { STAGES } from './story';

export const ANGLES = 18; // one frame every 4 degrees; the engine repeats every 72
const TURN = (2 * Math.PI) / 5 / ANGLES, BASE = '/images/home/engine/';
type Cut = 'w' | 'c'; // whole, cut open
export const file = (key: string) => `${BASE}${key}.avif`;
/** A full turn, in the same steps. An engine cut open looks the same only after all of it. */
export const ROUND = 5 * ANGLES;
/** Where each engine was rendered, as [frame, step]. Whole, a fifth of a turn is enough: every angle for the last, every second for the rest.
    Cut open it was rendered all the way round, in 36 pictures for the last and 24 for the rest; frame 0 is how it rests. */
const angles = (view: Cut, k: number): [number, number][] => { const last = k === STAGES - 1; if (view === 'c') { const n = last ? 36 : 24; return Array.from({ length: n }, (_, i) => [i, i * ROUND / n]); } return Array.from({ length: ANGLES }, (_, n): [number, number] => [n, n]).filter(([n]) => last || n % 2 === k % 2); };
const period = (view: Cut) => (view === 'c' ? ROUND : ANGLES);
type Shot = { tex?: WebGLTexture; used: number };
type Side = [key: string, away: number, weight: number];

const VERT = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D s0,s1,s2,s3; uniform vec4 turn,weight; uniform float plain,alpha;
const float E=.15707963,D=9.2,TZ=1.2,F=5.9444444,A=.6875;
const vec3 R=vec3(1,0,0);
vec3 lift(vec2 p,float a){ float z=8.2+2.*(a*255.-40.)/215.; vec3 f=vec3(0,cos(E),-sin(E)),u=vec3(0,sin(E),cos(E)); vec2 n=(p-.5)*2.; return vec3(0,-D*cos(E),TZ+D*sin(E))+z*(f+R*n.x*A/F+u*n.y/F); }
vec2 drop(vec3 X){ vec3 d=X-vec3(0,-D*cos(E),TZ+D*sin(E)); float z=dot(d,vec3(0,cos(E),-sin(E))); return vec2(d.x/A,dot(d,vec3(0,sin(E),cos(E))))*F/z*.5+.5; }
float deep(sampler2D s,vec2 p){ ivec2 n=textureSize(s,0); return texelFetch(s,clamp(ivec2(vec2(p.x,1.-p.y)*vec2(n)),ivec2(0),n-1),0).a; }
vec4 shot(sampler2D s,float t){
  if(abs(t)<1e-4) return vec4(texture(s,vec2(uv.x,1.-uv.y)).rgb,1);
  vec2 q=uv,e=vec2(0); float c=cos(t),n=sin(t);
  for(int i=0;i<5;i++){ vec3 X=lift(q,deep(s,q)); vec3 Y=vec3(c*X.x+n*X.y,-n*X.x+c*X.y,X.z); e=uv-drop(Y); if(i<4) q+=e*.9; }
  return vec4(texture(s,vec2(q.x,1.-q.y)).rgb,1./(1.+dot(e,e)*4e5));
}
void main(){
  if(plain>.5){ o=vec4(min(vec3(1),texture(s0,vec2(uv.x,1.-uv.y)).rgb*1.015),alpha); return; }
  vec4 a=weight.x>0.?shot(s0,turn.x):vec4(0),b=weight.y>0.?shot(s1,turn.y):vec4(0),c=weight.z>0.?shot(s2,turn.z):vec4(0),d=weight.w>0.?shot(s3,turn.w):vec4(0);
  float wa=weight.x*a.a,wb=weight.y*b.a,wc=weight.z*c.a,wd=weight.w*d.a; float pa=(weight.x+weight.y),pb=(weight.z+weight.w);
  vec3 first=pa>0.?(a.rgb*wa+b.rgb*wb)/max(1e-5,wa+wb):vec3(1),second=pb>0.?(c.rgb*wc+d.rgb*wd)/max(1e-5,wc+wd):first;
  float f=pb/(pa+pb),grown=smoothstep(0.,1.,(f*1.06-uv.y+.03)/.12+(f-.5)); // the next engine is built from the bell up, so two shapes never show through each other
  o=vec4(min(vec3(1),(pb>0.?mix(first,second,grown):first)*1.015),1); // paper that compression left at 253 is white again
}`;

export class Viewer {
  time = STAGES - 1; private angle = { w: (STAGES - 1) % ANGLES, c: 0 }; // in stages, and in 4-degree steps
  blade = 1; // 0 whole, 1 cut open; between them the cut comes down from the top
  straight = false; // moving through time only: each engine needs just the one frame rendered for its moment
  other: string | null = null; cover = 0; // a design from the wall, and how much of the engine it covers
  rest = false; // when nothing moves, the sharp frame replaces the light one
  onload?: () => void;
  private at: Record<string, WebGLUniformLocation | null> = {}; private shots = new Map<string, Shot>(); private blobs = new Map<string, Promise<Blob>>(); private tick = 0; private busy = 0; private queue: string[] = [];

  constructor(private canvas: HTMLCanvasElement, private most: number, private gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })!) {
    if (!gl) throw new Error('no webgl2');
    const make = (type: number, text: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); return s; }, p = gl.createProgram()!;
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); for (const n of ['turn', 'weight', 'plain', 'alpha']) this.at[n] = gl.getUniformLocation(p, n);
    for (let i = 0; i < 4; i++) gl.uniform1i(gl.getUniformLocation(p, `s${i}`), i); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Ask for a frame; the newest request is served first. */
  want(key: string, soon = true) { const s = this.shots.get(key); if (s) { s.used = this.tick; return; } this.shots.set(key, { used: this.tick }); this.queue[soon ? 'unshift' : 'push'](key); this.pump(); }
  has(key: string) { return !!this.shots.get(key)?.tex; }
  /** Fetch without decoding, so a later request is instant. */
  warm(key: string) { let b = this.blobs.get(key); if (!b) { b = fetch(file(key)).then((r) => { if (!r.ok) throw new Error(key); return r.blob(); }); b.catch(() => this.blobs.delete(key)); this.blobs.set(key, b); } return b; }
  private pump() {
    while (this.busy < 6 && this.queue.length) {
      const key = this.queue.shift()!, gl = this.gl; this.busy++;
      this.warm(key).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((image) => {
        const tex = gl.createTexture()!; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); image.close();
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        this.shots.set(key, { tex, used: this.tick }); this.trim(); this.onload?.();
      }).catch(() => { setTimeout(() => this.shots.delete(key), 4000); /* then it may be asked for again */ }).finally(() => { this.busy--; this.pump(); });
    }
  }
  private trim() { const all = [...this.shots].filter(([, s]) => s.tex).sort((a, b) => a[1].used - b[1].used); while (all.length > this.most) { const [k, s] = all.shift()!; this.gl.deleteTexture(s.tex!); this.shots.delete(k); } }

  /** Turn the engine by `turn` steps from how it rests. Its pattern also goes round one step with every version. */
  pose(turn: number) { const whole = wrap(turn + this.time, ANGLES), cut = wrap(turn, ROUND); this.angle = { w: whole > ANGLES - .001 ? 0 : whole, c: cut > ROUND - .001 ? 0 : cut }; }
  /** The picture this pose needs to open the engine is here. */
  get ready() { return this.near('c', Math.round(this.time)).length > 0; }
  /** Fetch it. */
  fetch() { this.need('c'); }
  /** Fetch how every version looks cut open, for a reader who opened one and may go through the rest. */
  open() { for (let k = STAGES; k--;) this.want(`s/c/${k}-0`, false); }
  /** Fetch the rest of the turn for an open engine, nearest first, so a drag never outruns its pictures. */
  round() { if (this.blade < .5) return; const k = Math.round(this.time), off = (n: number) => { const d = wrap(n - this.angle.c, ROUND); return Math.min(d, ROUND - d); }; for (const [i] of angles('c', k).sort((a, b) => off(a[1]) - off(b[1]))) this.want(`s/c/${k}-${i}`, false); }

  /** The two frames either side of an angle for one stage, from those that pass `ok`. */
  private sides(view: Cut, k: number, ok: (key: string) => boolean): Side[] {
    const all = period(view), angle = this.angle[view];
    if (view === 'w' && this.straight) { const n = k % ANGLES, key = `s/w/${k}-${n}`, d = wrap(n - angle + ANGLES / 2, ANGLES) - ANGLES / 2; if (Math.abs(d) < 1.01 && ok(key)) return [[key, d, 1]]; }
    let a: [string, number] | null = null, b: [string, number] | null = null;
    for (const [i, n] of angles(view, k)) { const key = `s/${view}/${k}-${i}`; if (!ok(key)) continue; let d = wrap(n - angle, all); if (d > all - .002) d = 0; const e = d ? d - all : 0; if (!b || d < b[1]) b = [key, d]; if (!a || e > a[1]) a = [key, e]; }
    if (!a || !b) return []; if (a[0] === b[0]) return [[a[0], Math.abs(a[1]) < b[1] ? a[1] : b[1], 1]];
    if (b[1] - a[1] < 5) { let u = -a[1] / (b[1] - a[1]); if (view === 'c') u = Math.max(0, Math.min(1, (u - .5) * 2.5 + .5)); return [[a[0], a[1], 1 - u], [b[0], b[1], u]]; } // each frame of an open engine sees parts the next one hides, so it changes over near the middle
    const c = -a[1] < b[1] ? a : b; return [[c[0], Math.abs(c[1]) < 4 ? c[1] : 0, 1]]; // too far to move the surface honestly, so hold the nearest frame
  }
  private sharp(view: Cut, k: number) {
    const angle = this.angle[view], at = angles(view, k).find(([, n]) => Math.abs(n - angle) < .002)?.[0]; return at !== undefined && (k === STAGES - 1 || at === (view === 'c' ? 0 : k % ANGLES)) ? `l/${view}/${k}-${at}` : null;
  }
  private near(view: Cut, k: number): Side[] { const l = this.sharp(view, k); return l && this.has(l) ? [[l, 0, 1]] : this.sides(view, k, (key) => this.has(key)); }
  /** Steps from this angle to the nearest rendered one, or to the next one in a direction. */
  stop(way = 0) {
    const view = this.blade > .5 ? 'c' : 'w', all = period(view);
    return angles(view, Math.round(this.time)).map(([, n]) => wrap(n - this.angle[view], all)).flatMap((d) => [d, d - all]).filter((d) => (way ? d * way > .3 : true)).reduce((a, d) => (Math.abs(d) < Math.abs(a) ? d : a), all);
  }
  /** Request what this pose needs. */
  private need(view: Cut) {
    const k = Math.floor(this.time + 1e-4), f = this.time - k;
    for (const q of f > .01 && k + 1 < STAGES ? [k, k + 1] : [k]) for (const [key] of this.sides(view, q, () => true)) this.want(key);
    const l = this.rest && f < .01 ? this.sharp(view, k) : null; if (l) this.want(l);
  }
  private pass(view: Cut, y0: number, y1: number) {
    const gl = this.gl, { height: h, width: w } = this.canvas, k = Math.max(0, Math.min(STAGES - 1, Math.floor(this.time + 1e-4))), f = Math.max(0, this.time - k);
    let one = this.near(view, k), two = f > .002 && k + 1 < STAGES ? this.near(view, k + 1) : [];
    for (let d = 1; view === 'w' && !one.length && !two.length && d < STAGES; d++) { one = this.near(view, Math.max(0, k - d)); if (!one.length) one = this.near(view, Math.min(STAGES - 1, k + d)); }
    if (!one.length) { one = two; two = []; } if (!one.length) return false;
    const turn = [0, 0, 0, 0], weight = [0, 0, 0, 0];
    [one[0], one[1], two[0], two[1]].forEach((s, i) => { if (!s) return; const shot = this.shots.get(s[0])!; shot.used = this.tick; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, shot.tex!); turn[i] = s[1] * TURN; weight[i] = s[2] * (two.length ? (i < 2 ? 1 - f : f) : 1); });
    gl.scissor(0, Math.round(h * y0), w, Math.round(h * y1) - Math.round(h * y0)); gl.uniform4fv(this.at.turn, turn); gl.uniform4fv(this.at.weight, weight); gl.uniform1f(this.at.plain, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
  draw() {
    const gl = this.gl, { height: h, width: w } = this.canvas; this.tick++; gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); // a part that has not arrived is the page, not black
    let ok = true; const edge = 1 - this.blade * 1.02; // the blade travels from the top of the frame to the bottom
    if (this.blade > 0) { this.need('c'); if (!this.pass('c', Math.max(0, edge), 1)) { ok = false; this.need('w'); this.pass('w', Math.max(0, edge), 1); } } // a section that has not arrived shows the whole engine
    if (this.blade < 1) { this.need('w'); ok = this.pass('w', 0, Math.min(1, Math.max(0, edge))) && ok; }
    const s = this.other && this.cover > .001 ? this.shots.get(this.other) : null;
    if (s?.tex) { s.used = this.tick; gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.scissor(0, 0, w, h); gl.uniform1f(this.at.plain, 1); gl.uniform1f(this.at.alpha, this.cover); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return ok;
  }
}
