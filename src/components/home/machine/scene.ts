import { Renderer, solid, tray, tubeGeo, bez, persp, lookAt, mul, move, size, turnX, turnY, at, type Item, type M4, type Mesh, type Tex, type V3 } from './gl';
import { BOXES, HOPS, LAYERS, NET, TRIES, recordedAt, terminal, type Box, type Seg } from './timeline';

export type MachinePart = 'terminal' | 'image' | Box | 'agent' | 'size' | 'gate' | 'power';
type Look = { play: number; open: number; part: MachinePart | null; hover: MachinePart | null; yaw: number; pitch: number; stopped: boolean };
export type MachineSetup = { agent: { id: string; name: string }; logos: Record<string, HTMLImageElement>; cpu: number; memory: number; rule: 'open' | 'strict' | 'blocked'; sans: string; mono: string };
export type MachineTag = { id: string; x: number; y: number; text: string; note?: string; kind: 'packet' | 'host' | 'shut' | 'layer'; side?: 'l' | 'r' | 'c' };
type Spot = { x: number; y: number; w: number; h: number };

const BLACK = '#0d0b14', VIOLET = '#5B3FD6', GOLD = '#FFC933', SHELL = '#d9d8df', PAPER = '#f1f0f6';
const sat = (x: number) => Math.min(1, Math.max(0, x));
const step = (a: number, b: number, x: number) => sat((x - a) / (b - a));
const ease = (x: number) => { x = sat(x); return x * x * (3 - 2 * x); };
const out = (x: number) => 1 - Math.pow(1 - sat(x), 3);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Plan = {
  W: number; D: number; stack: [number, number, number, number]; mod: number; at: Record<Box, [number, number]>;
  agent: [number, number, number, number]; cpu: [number, number]; mem: [number, number]; gate: { x: number; z: number; a: number; run: number; gap: number }; cols: number; yaw: number; pitch: number;
};
const WIDE: Plan = {
  W: 15.2, D: 6.5, stack: [-5.55, -1.45, 3.1, 2.5], mod: 2.5, at: { redis: [-1.95, -1.5], postgres: [2.2, -1.5], app: [0.2, 1.42] },
  agent: [-5.55, 1.5, 3.35, 2.25], cpu: [-3.05, 1.4], mem: [-1.75, 1.4], gate: { x: 4.42, z: -1.5, a: -Math.PI / 2, run: 4.62, gap: 1.9 }, cols: 96, yaw: -0.16, pitch: 0.62,
};
const TALL: Plan = {
  W: 7.8, D: 8.2, stack: [-2.0, -2.5, 2.9, 2.3], mod: 1.86, at: { redis: [0.72, -2.62], postgres: [2.66, -2.62], app: [1.7, -0.25] },
  agent: [-2.0, 0.05, 2.95, 1.75], cpu: [-2.6, 2.6], mem: [-1.0, 2.6], gate: { x: 1.72, z: 1.45, a: -Math.PI / 2, run: 2.52, gap: 1.17 }, cols: 38, yaw: -0.1, pitch: 0.72,
};
const H = 0.82, F = 0.2, WALL = 0.26, LID = 0.3, MH = 0.6, SLOPE = 0.2;

const sheet = (w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const e = document.createElement('canvas'); e.width = Math.round(w); e.height = Math.round(h);
  draw(e.getContext('2d')!, e.width, e.height); return e;
};

export class MachineScene {
  private m: Record<string, Mesh> = {}; private t: Record<string, Tex> = {}; private keys: Record<string, string> = {};
  plan: Plan; private w = 1; private h = 1; private cam = { to: [0, 1, 0] as V3, d: 40, yaw: 0, pitch: 0.6, ready: false };
  private screen = document.createElement('canvas'); private vp: M4 = move(0, 0, 0); private moving = true;
  /** What the request in flight says, for the caption under a small machine. */
  say = '';
  spots: Partial<Record<MachinePart, Spot>> = {}; tags: MachineTag[] = []; inset = { l: 0, r: 0, t: 0, b: 0 };
  /** The width at the right that the options take. The three sites are named under them. */ aside = 0;
  constructor(private s: Renderer, private canvas: HTMLCanvasElement, tall: boolean, private setup: MachineSetup) { this.plan = tall ? TALL : WIDE; this.build(); }
  configure(s: MachineSetup) { this.setup = s; }
  resize(w: number, h: number, dpr: number) { if (w !== this.w || h !== this.h) this.cam.ready = false; this.w = w; this.h = h; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); }
  private build() {
    const { W, D, mod, stack, agent, gate } = this.plan, mk = (k: string, g: Parameters<Renderer['mesh']>[0]) => (this.m[k] = this.s.mesh(g));
    const half = gate.gap * 1.5 + 0.1;
    // the doorway is cut through a right wall; on the tall machine the case is turned so it faces front
    mk('case', tray(D, H, W, 0.6, 0.09, WALL, F, { z: -gate.x, half, y: F }));
    mk('mark', solid(3.4, 0.02, 1.7, 0.01, 0.002)); mk('decal', solid(7, H - 0.2, 0.01, 0.004, 0.001)); mk('floor', solid(W - WALL * 2 - 0.02, 0.02, D - WALL * 2 - 0.02, 0.36, 0.004));
    mk('lid', solid(W, LID, D, 0.6, 0.09)); mk('glass', solid(W - 0.36, 0.03, D - 0.36, 0.44, 0.01));
    LAYERS.forEach((l, i) => mk('l' + i, solid(stack[2], this.thick(l.mb), stack[3], 0.16, Math.min(0.03, this.thick(l.mb) * 0.4))));
    mk('mod', tray(mod, MH, mod, 0.26, 0.05, 0.1, 0.12)); mk('cover', solid(mod - 0.14, 0.05, mod - 0.14, 0.2, 0.018)); mk('back', solid(mod - 0.16, 0.03, mod - 0.16, 0.19, 0.01)); mk('card', solid(mod - 0.3, 0.05, mod - 0.3, 0.12, 0.012));
    mk('agent', solid(agent[2], 0.46, agent[3], 0.26, 0.06)); mk('agentface', solid(agent[2] - 0.16, 0.04, agent[3] - 0.16, 0.2, 0.015)); mk('cpu', solid(1.2, 0.12, 1.3, 0.09, 0.03)); mk('die', solid(1.04, 0.05, 1.14, 0.05, 0.015)); mk('mem', solid(0.07, 0.34, 1.3, 0.02, 0.012)); mk('ram', solid(0.15, 0.17, 0.25, 0.02, 0.012)); mk('pins', solid(0.085, 0.08, 1.18, 0.01, 0.005));
    mk('tube', tubeGeo()); mk('pill', solid(0.46, 0.27, 0.3, 0.12, 0.09)); mk('plug', solid(0.26, 0.2, 0.26, 0.07, 0.03)); mk('hub', solid(0.95, 0.34, 0.95, 0.2, 0.06));
    mk('post', solid(WALL - 0.03, H - F - 0.08, gate.gap * 0.14, 0.05, 0.02)); mk('beam', solid(WALL, 0.15, gate.gap * 3 + 0.2, 0.02, 0.06)); mk('sill', solid(WALL + 0.02, F, gate.gap * 3 + 0.2, 0.03, 0.02));
    mk('door', solid(gate.gap * 0.9, 1.12, 0.1, 0.05, 0.03)); mk('dot', solid(0.24, 0.08, 0.24, 0.12, 0.03)); mk('screw', solid(0.2, 0.05, 0.2, 0.1, 0.02)); mk('hinge', solid(1.5, 0.3, 0.3, 0.15, 0.14));
    mk('button', solid(0.5, 0.12, 0.5, 0.25, 0.04)); mk('foot', solid(0.7, 0.1, 0.7, 0.35, 0.02));
  }
  /** Thickness is the layer's real size: 163 MB is 1.12 tall. The kilobyte layers are drawn at the thinnest line that can be seen. */
  private thick(mb: number) { return Math.max(0.016, (mb / 163) * 1.12); }

  private paint(key: string, stamp: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    if (this.keys[key] !== stamp) { this.t[key] = this.s.texture(sheet(w, h, draw), this.t[key]); this.keys[key] = stamp; }
    return this.t[key];
  }
  private paintTerminal(t: number) {
    const { W, D, cols } = this.plan, { lines: all, key } = terminal(t), lines = cols > 60 ? all : all.flatMap((l) => this.wrap(l, cols));
    const stamp = `${key}`;
    if (this.keys.term === stamp) return this.t.term;
    this.keys.term = stamp;
    const c = this.screen, w = cols > 60 ? 1536 : 1024, h = Math.round((w * (D - 0.36)) / (W - 0.36));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d')!, pad = w * 0.026, cw = (w - pad * 2) / cols, fs = cw / 0.6, lh = fs * 1.42, rows = Math.floor((h - pad * 1.9) / lh);
    g.fillStyle = '#0d0b14'; g.fillRect(0, 0, w, h); g.textBaseline = 'alphabetic';
    const first = Math.max(0, lines.length + 1 - rows);
    const ink: Record<string, string> = { '': '#f4f3f9', b: '#a898f5', g: '#ffffff', d: '#8d88a3', r: '#ffffff' };
    for (let i = 0; i < rows; i++) {
      const line = lines[first + i]; if (!line) break;
      let col = 0; const y = pad * 0.95 + lh * (i + 0.8), cmd = line[0]?.[1].startsWith('$');
      for (const [k, v] of line as Seg[]) {
        g.font = `${cmd || k === 'g' ? 600 : 450} ${fs}px ${this.setup.mono}`; g.fillStyle = cmd && k !== 'd' ? '#ffffff' : ink[k] ?? ink[''];
        if (col < cols) {
          // one cell at a time where the font would join or widen characters
          const q = this.whole(v, cols - col);
          if (q.includes('\u2714')) this.tick(g, pad + (col + q.indexOf('\u2714')) * cw, y, cw);
          if (/[=\u2714\u2139\u2800-\u28ff]/.test(q)) for (let j = 0; j < q.length; j++) g.fillText(q[j] === '\u2714' ? '' : q[j] === '\u2139' ? 'i' : q[j], pad + (col + j) * cw, y, cw * 1.02); else g.fillText(q, pad + col * cw, y);
        }
        col += v.length;
      }
    }
    const y = lines.length - first; if (y >= 0 && y < rows) { g.fillStyle = '#ffffff'; g.fillRect(pad, pad * 0.95 + lh * y + lh * 0.1, cw, lh * 0.82); }
    return (this.t.term = this.s.texture(c, this.t.term));
  }
  /** Drawn, because some phones show this character as a coloured picture. */
  private tick(g: CanvasRenderingContext2D, x: number, y: number, w: number) { g.save(); g.strokeStyle = g.fillStyle; g.lineWidth = w * 0.2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + w * 0.08, y - w * 0.5); g.lineTo(x + w * 0.38, y - w * 0.14); g.lineTo(x + w * 0.92, y - w * 0.98); g.stroke(); g.restore(); }
  /** The narrow screen wraps short lines between words; long progress rows are cut instead. */
  private wrap(line: Seg[], cols: number): Seg[][] {
    const n = line.reduce((a, q) => a + q[1].length, 0); if (n <= cols || n > cols * 2) return [line];
    const space = line.map((q) => q[1]).join('').lastIndexOf(' ', cols - 1) + 1, room = space > cols / 3 ? space : cols;
    const a: Seg[] = [], b: Seg[] = []; let c = 0;
    for (const [k, v] of line) { const r = Math.max(0, room - c); if (v.slice(0, r)) a.push([k, v.slice(0, r)]); if (v.slice(r)) b.push([k, v.slice(r)]); c += v.length; }
    return [a, ...this.wrap(b, cols)];
  }
  /** What fits of a line; a table column that would be cut in half is left off whole. */
  private whole(v: string, room: number) { if (room < 4 && v.length > room) return ''; if (v.startsWith('NAME ') && v.length > room) { const h = v.slice(0, room > 60 ? v.indexOf('STATUS') : room); return room > 60 ? h.trimEnd() : h.slice(0, h.lastIndexOf('   ')).trimEnd(); } if (v.length <= room) return v; const w = v.slice(0, room), at = w.lastIndexOf('   '); return at > room * 0.75 ? w.slice(0, at) : w; }
  private rise = 1;
  /** Printed on a surface that leans away: letters are drawn taller so they look right from the camera. */
  private lean<T>(k: number, f: () => T): T { this.rise = k; try { return f(); } finally { this.rise = 1; } }
  private text(c: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, weight: number, fill: string, mono = false, track = 0, max?: number) {
    c.font = `${weight} ${px}px ${mono ? this.setup.mono : this.setup.sans}`; (c as unknown as { letterSpacing: string }).letterSpacing = `${track * px}px`; c.fillStyle = fill;
    c.save(); c.translate(x, y); c.scale(1, this.rise); if (max) c.fillText(s, 0, 0, max); else c.fillText(s, 0, 0); c.restore();
  }
  private floorTex(T: number) {
    const { W, D, at: a, mod, stack, agent, cpu, mem, gate } = this.plan, fw = W - WALL * 2 - 0.02, fd = D - WALL * 2 - 0.02;
    return this.paint('floor', `${this.setup.sans}${this.setup.cpu}/${this.setup.memory}/${T > 9.8}${T > 20.4}`, 2048, (2048 * fd) / fw, (c, w) => {
      const k = w / fw, X = (x: number) => (x + fw / 2) * k, Z = (z: number) => (z + fd / 2) * k;
      c.fillStyle = '#0f0d15'; c.fillRect(0, 0, 9999, 9999);
      c.strokeStyle = '#211d2e'; c.lineWidth = 0.03 * k;
      const run = (x0: number, z0: number, x1: number, z1: number, n: number) => { for (let i = 0; i < n; i++) { const o = (i - n / 2) * 0.1, d = Math.min(Math.abs(x1 - x0), Math.abs(z1 - z0)) * Math.sign(z1 - z0); c.beginPath(); c.moveTo(X(x0 + o), Z(z0)); c.lineTo(X(x0 + o), Z(z1 - d + o)); c.lineTo(X(x0 + o + Math.abs(d) * Math.sign(x1 - x0)), Z(z1 + o)); c.lineTo(X(x1), Z(z1 + o)); c.stroke(); } };
      run(cpu[0], cpu[1], a.app[0], 0, 7); run(mem[0], mem[1], a.postgres[0], 0.3, 7); run(a.postgres[0] + 1.4, a.postgres[1], gate.x, gate.z, 6); run(gate.x + 1.6, -fd / 2, gate.x + 2.4, 1.2, 8); run(stack[0] + 1.7, -fd / 2, a.redis[0], 0, 6);
      const dock = (x: number, z: number, dw: number, dd: number, name: string) => {
        c.strokeStyle = '#4a4560'; c.lineWidth = 0.022 * k; c.beginPath(); c.roundRect(X(x - dw / 2 - 0.09), Z(z - dd / 2 - 0.09), (dw + 0.18) * k, (dd + 0.18) * k, 0.3 * k); c.stroke();
        c.textAlign = 'center'; this.text(c, name, X(x), Z(z) + 0.1 * k, 0.3 * k, 600, '#5d5776', false, -0.02); c.textAlign = 'left';
      };
      dock(stack[0], stack[1], stack[2], stack[3], 'image'); dock(agent[0], agent[1], agent[2], agent[3], 'agent');
      for (const b of ['redis', 'postgres', 'app'] as Box[]) dock(a[b][0], a[b][1], mod, mod, T > (b === 'app' ? 20.4 : 9.8) ? '' : b);
      const label = (s: string, x: number, z: number) => { c.textAlign = 'center'; this.text(c, s, X(x), Z(z), 0.27 * k, 600, '#e8e6f0', false, -0.01); c.textAlign = 'left'; };
      label(`${this.setup.cpu} vCPU`, cpu[0], cpu[1] - (W > 10 ? 1.22 : 1.2)); label(`${this.setup.memory} GiB`, mem[0], mem[1] - (W > 10 ? 1.22 : 1.2));
    });
  }
  private gatePoint(u: number, v: number, y = 0): V3 {
    const g = this.plan.gate, c = Math.cos(g.a), s = Math.sin(g.a);
    return [g.x + c * u + s * v, y, g.z - s * u + c * v];
  }
  private lane(i: number): V3[] {
    const g = this.plan.gate, v = (1 - i) * g.gap;
    return [this.gatePoint(0.1, 0, F + 0.16), this.gatePoint(g.run * 0.55, 0, F + 0.16), this.gatePoint(g.run * 0.35, v, F + 0.12), this.gatePoint(g.run, v, F + 0.12)];
  }
  private cable(a: Box | 'terminal', b: Box | 'terminal'): V3[] {
    const P = this.plan, q = P.mod / 2;
    const [ax, az] = P.at.app;
    if (a === 'terminal' || b === 'terminal') {
      const c: V3[] = [[ax, H - 0.1, -P.D / 2 + 0.3], [ax, H + 0.5, -P.D / 2 + 1.0], [ax, H + 0.6, az - q - 0.9], [ax, F + 0.5, az - q]];
      return a === 'terminal' ? c : c.reverse();
    }
    const o = a === 'app' ? b : a, [x, z] = P.at[o], s = Math.sign(x - ax), k = P.W < 10 ? 0.5 : 0.8;
    const c: V3[] = [[ax + s * k, F + 0.44, az - q], [ax + s * (k + 0.1), F + 1.15, az - q - 0.55], [x - s * 0.1, F + 1.15, z + q + 0.65], [x, F + 0.36, z + q]];
    return a === 'app' ? c : c.reverse();
  }

  draw(look: Look, dt: number): boolean {
    const P = this.plan, { W, D } = P, it: Item[] = [], T = recordedAt(look.play), op = look.open;
    const add = (mesh: string, i: Omit<Item, 'mesh'>) => it.push({ mesh: this.m[mesh], ...i });
    const lift = ease(step(0.25, 0.95, op)), dead = look.stopped ? 1 - op : 0, live = 1 - ease(dead * 1.6);
    this.busy = false; this.aim(look, dt);
    this.tags = []; this.say = ''; this.s.boxes = [];
    this.s.room = { x: 0, z: 0, hw: W / 2 - WALL, hd: D / 2 - WALL, y0: F, y1: H };
    const block = (x: number, z: number, w: number, d: number, y1: number) => { if (lift > 0.4) this.s.boxes.push({ x, z, hw: w / 2, hd: d / 2, y0: F, y1: mix(F + 0.05, y1, lift) }); };
    /* case, floor, lid */
    const face = this.paint('front', this.setup.sans, 1400, 1400 * (H / 7), (c, w, h) => {
      this.text(c, 'Firecracker', w * 0.02, h * 0.63, h * 0.36, 660, '#17151f', false, -0.025); const x = c.measureText('Firecracker').width; this.text(c, 'Linux 6.1.193', w * 0.02 + x + h * 0.2, h * 0.63, h * 0.36, 480, '#5b576b', false, -0.02);
    });
    add('case', { behind: true, m: turnY(P.gate.a), color: SHELL, rough: 0.34, metal: 0.55 });
    if (W > 10) add('decal', { m: move(-W / 2 + 4.9, 0.1, D / 2 - 0.004), color: SHELL, rough: 0.34, metal: 0.55, tex: face, face: 'front', rect: [-3.5, -0.1, 7, H], cast: false, ink: true });
    add('floor', { behind: true, m: move(0, F - 0.005, 0), color: '#0f0d15', rough: 0.8, tex: this.floorTex(T), face: 'top', rect: [-W / 2 + WALL, -D / 2 + WALL, W - WALL * 2, D - WALL * 2] });
    const ang = -mix(0, 1.86, ease(op)), hinge = mul(move(0, H, -D / 2 + 0.02), mul(turnX(ang), move(0, 0, D / 2 - 0.02)));
    const lid = this.lerp('lid', look.part && look.part !== 'terminal' ? 0 : 1, dt, 6);
    add('lid', { behind: true, alpha: lid, m: hinge, color: SHELL, rough: 0.34, metal: 0.55 });
    for (const x of [-W * 0.3, W * 0.3]) add('hinge', { alpha: lid, m: move(x, H - 0.2, -D / 2 - 0.02), color: '#2a2636', rough: 0.35, metal: 0.4 });
    if (lift > 0.1) for (const x of [-1, 1]) for (const z of [-1, 1]) if (x < 0 || z < 0) add('screw', { m: move(x * (W / 2 - WALL - 0.24), F, z * (D / 2 - WALL - 0.24)), color: '#a9a5ba', rough: 0.25, metal: 0.85 });
    if (op < 0.75) add('mark', { m: mul(hinge, move(0, LID - 0.012, 0)), color: SHELL, cast: false, ink: true, rough: 0.5, tex: this.paint('mark', this.setup.sans, 1024, 512, (c) => { c.textAlign = 'center'; this.lean(1.35, () => { this.text(c, 'Tangle', 512, 322, 210, 680, '#ffffff', false, -0.055); this.text(c, 'Tangle', 512, 318, 210, 680, '#a5a2b0', false, -0.055); }); }), face: 'top', rect: [-1.7, -0.85, 3.4, 1.7] });
    // the lid's underside is the screen: flip it so the text faces you when it is open
    const term = this.paintTerminal(this.setup.rule === 'strict' ? T : Math.min(T, 99));
    const under = mul(hinge, mul(move(0, 0.012, 0), new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1])));
    add('glass', { behind: true, alpha: lid, m: under, color: BLACK, rough: 0.1, emit: step(0.12, 0.3, op) * live, glass: 0.1, tex: term, face: 'top', rect: [-W / 2 + 0.18, -D / 2 + 0.18, W - 0.36, D - 0.36] });
    const bx = -W / 2 + 0.95;
    add('button', { m: mul(move(bx, H / 2, D / 2 - 0.05), turnX(Math.PI / 2)), color: look.stopped ? SHELL : GOLD, rough: 0.35, tex: this.paint('pw', 'p', 128, 128, (c) => {
      c.strokeStyle = '#0d0b14'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(64, 68, 27, -0.95, Math.PI + 0.95); c.moveTo(64, 30); c.lineTo(64, 62); c.stroke();
    }), face: 'top', rect: [-0.25, -0.25, 0.5, 0.5] });

    /* the image */
    const [sx, sz, sw, sd] = P.stack; let y = F + 0.03; const fan = this.lerp('fan', look.part === 'image' ? 1 : 0, dt, 7);
    const gap = mix(0.045, 0.3, fan); let top = F;
    LAYERS.forEach((l, i) => {
      const h = this.thick(l.mb), p = step(l.from, l.land, T), slab = l.mb > 100;
      const fall = slab ? (1 - ease(p)) * 1.0 : (1 - out(p)) * 1.7, vis = step(0, 0.12, p) * lift;
      if (vis > 0.01) {
        const opt: Omit<Item, 'mesh'> = { m: mul(move(sx, F + (y - F + fall) * lift, sz), size(vis, Math.max(lift, 0.02), vis)), color: l.yours ? (l.mb > 1 ? VIOLET : '#8d78ea') : PAPER, rough: 0.42, calm: true };
        if (slab) { opt.tex = this.paint('slab', this.setup.sans, 1024, (1024 * h) / sw, (c, w, hh) => { this.text(c, 'Node', w * 0.055, hh * 0.4, hh * 0.3, 660, '#0d0b14', false, -0.04); const nx = c.measureText('Node').width; this.text(c, '163 MB', w * 0.085 + nx, hh * 0.4, hh * 0.3, 480, '#45415a', false, -0.03); }); opt.face = 'front'; opt.rect = [-sw / 2, 0, sw, h]; }
        if (i === LAYERS.length - 1) { opt.color = VIOLET; opt.tex = this.paint('top', this.setup.sans, 1024, (1024 * sd) / sw, (c, w, hh) => { this.lean(1.5, () => { this.text(c, 'orders-app', w * 0.06, hh * 0.3, w * 0.135, 660, '#ffffff', false, -0.045); this.text(c, '245 MB', w * 0.062, hh * 0.54, w * 0.105, 500, '#ffffff', false, -0.03); }); }); opt.face = 'top'; opt.rect = [-sw / 2, -sd / 2, sw, sd]; }
        add('l' + i, opt);
        if (p >= 1) top = y + h;
      }
      y += h + gap;
    });
    if (top > F) block(sx, sz, sw, sd, Math.min(top, 1.6));

    /* the containers */
    const code = HOPS.filter((h) => look.play >= h.a && look.play < h.b)[0];
    for (const b of ['redis', 'postgres', 'app'] as Box[]) {
      const [x, z] = P.at[b], c = BOXES[b], q = P.mod, prog = step(c.pull[0], c.pull[1], T), rise = b === 'app' ? out(prog) : ease(prog) * 0.55 + ease(step(c.made - 0.25, c.made, T)) * 0.45;
      if (rise < 0.01 || lift < 0.02) continue;
      const on = step(c.up, c.up + 0.12, T) * live, open = this.lerp('o' + b, look.part === b ? 1 : 0, dt, 6), hov = this.lerp('h' + b, look.hover === b && look.part !== b ? 1 : 0, dt, 12);
      const busy = code && (code.from === b || code.to === b) ? 1 : 0;
      const by = F + 0.02 - (1 - rise) * 1.25 + hov * 0.1 - (1 - lift) * 1.25, base = move(x, by, z), wedge: V3 = [SLOPE, 0.3, q / 2];
      add('mod', { m: base, color: b === 'app' ? VIOLET : PAPER, rough: 0.38, wedge });
      const inside = this.paint('in' + b, this.setup.sans, 640, 640, (g, w) => this.inside(b, g, w));
      if (open > 0.01) add('card', { m: mul(base, move(0, 0.16 + open * 0.2, 0)), color: '#ffffff', rough: 0.6, wedge: [SLOPE, -1, q / 2], tex: inside, face: 'top', rect: [-(q - 0.3) / 2, -(q - 0.3) / 2, q - 0.3, q - 0.3] });
      const told = b === 'app' ? (look.play >= 8.6 ? 3 : look.play >= 7.7 ? 2 : look.play >= 5.9 ? 1 : 0) : b === 'postgres' ? (look.play >= 5.32 ? 1 : 0) : look.play >= 7.7 ? 1 : 0;
      const face = this.paint('f' + b, `${on > 0.5}${told}${busy}${this.setup.sans}`, 640, 640, (g, w) => this.lean(1.22, () => this.cover(b, g, w, on > 0.5, told, !!busy)));
      const slope = Math.atan(SLOPE), hy = MH + SLOPE * q - 0.02;
      const cov = mul(base, mul(move(0, hy, -q / 2 + 0.07), mul(turnX(slope - open * 2.55), move(0, 0, q / 2 - 0.07))));
      const off = 1 - ease(step(0.35, 0.95, open));
      add('cover', { alpha: off, m: cov, color: BLACK, rough: 0.12, emit: 0.8 + 0.2 * on, glass: 0.12, tex: face, face: 'top', rect: [-(q - 0.14) / 2, -(q - 0.14) / 2, q - 0.14, q - 0.14] });
      if (open > 0.02) add('back', { alpha: off, m: mul(cov, move(0, -0.028, 0)), color: PAPER, rough: 0.4 });
      block(x, z, q, q, F + (MH + 0.2) * rise);
    }
    /* cables */
    const wired = ease(step(23.6, 23.836, T)) * lift;
    if (wired > 0.02) for (const b of ['redis', 'postgres', 'terminal'] as const) {
      const c = this.cable('app', b); let pulse: [number, number] = [0, 0];
      if (code && (code.from === b || code.to === b)) { const k = step(code.a, code.b, look.play); pulse = [code.from === 'app' ? ease(k) : 1 - ease(k), 0.16]; }
      add('tube', { cable: c, radius: 0.062 * wired, color: '#6a4df0', rough: 0.35, pulse });
      for (const k of [0, 3]) if (b !== 'terminal' || k === 0) add('plug', { m: mul(move(c[k][0], c[k][1] - 0.1, c[k][2]), size(wired, wired, wired)), color: '#2a2636', rough: 0.4 });
    }
    if (code && op > 0.9) {
      const k = ease(step(code.a, code.b, look.play)), c = this.cable(code.from, code.to), p = bez(c, k), n = bez(c, Math.min(1, k + 0.02)), m = bez(c, Math.max(0, k - 0.02));
      add('pill', { m: mul(move(p[0], p[1] - 0.1, p[2]), turnY(Math.atan2(-(n[2] - m[2]), n[0] - m[0]))), color: GOLD, emit: 0.35, rough: 0.35, cast: false });
      const o = code.from === 'app' ? code.to : code.from, side = W < 10 ? 'c' : o === 'postgres' ? 'r' : o === 'redis' ? 'l' : 'c', q = this.project(side === 'c' ? [p[0], p[1] + 0.42, p[2]] : [p[0], p[1] + 0.1, p[2]]); if (W < 10) this.say = code.text; else this.tags.push({ id: 'packet', x: q[0] + (side === 'r' ? 22 : side === 'l' ? -8 : 0), y: q[1], text: code.text, kind: 'packet', side });
    }

    /* the agent: choosing another lifts the block out, turns it over and sets it back with its new face */
    const [ax, az, aw, ad] = P.agent, turn = this.turn;
    if (turn.face?.id !== this.setup.agent.id && turn.t >= 1) turn.t = turn.face ? 0 : 1;
    if (turn.t < 1) { turn.t = Math.min(1, turn.t + dt / 0.8); this.busy = true; }
    if (turn.t > 0.42) turn.face = this.setup.agent;
    if (lift > 0.02 && turn.face) {
      const face = turn.face, logo = this.setup.logos[face.id], up = turn.t < 1 ? 1.75 * out(step(0, 0.3, turn.t)) * (1 - Math.pow(step(0.68, 1, turn.t), 2)) : 0, over = ease(step(0.12, 0.8, turn.t)) * Math.PI * 2;
      const fw = aw - 0.16, fd = ad - 0.16, ly = F + 0.02 + up - (1 - lift) * 0.8 + this.lerp('ha', look.hover === 'agent' ? 0.1 : 0, dt, 12);
      // it turns about its socket, so the cable never lets go
      const am = mul(move(ax, ly + 0.24, az - 0.1), mul(turnX(-over % (Math.PI * 2)), move(0, -0.24, 0.1)));
      add('agent', { m: am, color: PAPER, rough: 0.38, wedge: [SLOPE, 0.2, ad / 2] });
      add('agentface', { m: mul(am, move(0, 0.445, 0)), color: BLACK, rough: 0.12, emit: 0.92, glass: 0.12, wedge: [SLOPE, -1, ad / 2], tex: this.paint('agent', `${face.id}${!!logo}${this.setup.sans}`, 1400, (1400 * fd) / fw, (c, w, hh) => {
        c.fillStyle = BLACK; c.fillRect(0, 0, w, hh);
        this.lean(1.22, () => {
          if (logo) this.badge(c, logo, w * 0.065, hh * 0.08, (hh * 0.56) / 1.22);
          this.text(c, face.name, w * 0.06, hh * (logo ? 0.88 : 0.6), logo ? 175 : 200, 680, '#ffffff', false, -0.05, w * 0.88);
        });
      }), face: 'top', rect: [-fw / 2, -fd / 2, fw, fd] });
      block(ax, az, aw, ad, F + 0.6);
      const e = ax + aw / 2, ax2 = W > 10 ? e + 0.14 : e + 0.2, wire: V3[] = [[e - 0.02, ly + 0.22, az - 0.1], [ax2 + 0.16 + up * 0.12, ly + 0.28, az - 0.15], [ax2, F + 0.15, az - 1.2], [ax2, F + 0.12, P.stack[1]]];
      if (lift > 0.9) {
        add('tube', { cable: wire, radius: 0.062, color: '#6a4df0', rough: 0.35 }); add('plug', { m: move(e - 0.02, ly + 0.12, az - 0.1), color: '#2a2636', rough: 0.4 });
        add('tube', { cable: [wire[3], [ax2, F + 0.1, P.stack[1] - 1.2], [ax2, F + 0.3, -D / 2 + 0.5], [ax2, H - 0.05, -D / 2 + 0.2]], radius: 0.062, color: '#6a4df0', rough: 0.35 });
      }
      const cy = F + 0.02 - (1 - lift) * 0.6, n = Math.min(8, Math.max(1, Math.ceil(this.setup.memory / 4))), cells = this.setup.cpu;
      add('cpu', { m: move(P.cpu[0], cy, P.cpu[1]), color: '#e8e6f0', rough: 0.4 });
      add('die', { m: move(P.cpu[0], cy + 0.115, P.cpu[1]), color: BLACK, rough: 0.2, emit: 0.7, glass: 0.15, face: 'top', rect: [-0.52, -0.57, 1.04, 1.14], tex: this.paint('die', String(cells), 256, 280, (c, w, h) => {
        c.fillStyle = BLACK; c.fillRect(0, 0, w, h); const across = Math.min(4, Math.ceil(Math.sqrt(cells / 1.2))), down = Math.ceil(cells / across), cw = (w - 40) / across, ch = (h - 40) / down;
        for (let i = 0; i < cells; i++) { c.fillStyle = VIOLET; c.beginPath(); c.roundRect(20 + (i % across) * cw + 6, 20 + Math.floor(i / across) * ch + 6, cw - 12, ch - 12, 6); c.fill(); }
      }) });
      for (let i = 0; i < n; i++) {
        const x = P.mem[0] + (i - (n - 1) / 2) * Math.min(0.33, 1.4 / n), z = P.mem[1];
        add('mem', { m: move(x, cy, z), color: VIOLET, rough: 0.4 }); add('pins', { m: move(x, cy + 0.01, z), color: GOLD, rough: 0.3 });
        for (let k = 0; k < 4; k++) add('ram', { m: move(x, cy + 0.13, z + (k - 1.5) * 0.31), color: '#17141f', rough: 0.35 });
      }
    }

    /* the gate */
    const g = P.gate, spin = turnY(g.a), half = g.gap * 1.5;
    const put = (u: number, v: number, y: number) => mul(move(...this.gatePoint(u, v, y)), spin);
    for (const v of [-half, -g.gap / 2, g.gap / 2, half]) add('post', { m: put(g.run, v, F), color: SHELL, rough: 0.34, metal: 0.55 });
    add('beam', { m: put(g.run, 0, H - 0.15), color: SHELL, rough: 0.34, metal: 0.55 });
    if (lift > 0.05) add('hub', { m: put(0, 0, F - (1 - lift) * 0.4), color: PAPER, rough: 0.38 });
    const net = look.play >= NET, code2 = this.setup.rule === 'strict';
    for (let i = 0; i < 3; i++) {
      const q = TRIES[i], ok = !net || this.setup.rule === 'open' || (code2 && i < 2), shut = this.lerp('d' + i, ok ? 0 : 1, dt, 9), v = (1 - i) * g.gap, c = this.lane(i);
      const end: V3 = W > 10 ? [W / 2 + 0.95 + i * 0.28, 0.05, D / 2 + 2.15 - i * 0.82] : [g.x - 1.55, 0.05, D / 2 + 0.8 + i * 0.72], d0 = this.gatePoint(g.run, v, 0.05);
      const far: V3[] = [d0, [d0[0], 0.05, end[2] + 0.1], [d0[0] + (W > 10 ? 0.4 : -0.3), 0.05, end[2]], end];
      if (lift > 0.5) {
        add('tube', { cable: c, radius: 0.05, color: '#e9e7f2', rough: 0.4 });
        add('tube', { cable: far, radius: 0.035, color: ok ? BLACK : '#c5c2d1', rough: 0.5, cast: false });
        add('dot', { m: move(end[0], 0.01, end[2]), color: ok ? BLACK : '#c5c2d1', rough: 0.4 });
      }
      let hit = 0;
      const pill = (p: V3, col: string, s = W > 10 ? 1.5 : 1.15) => { add('pill', { m: mul(mul(move(p[0], p[1] - 0.06, p[2]), spin), size(s, s, s)), color: col, emit: 0.3, rough: 0.35, cast: false }); return p; };
      const along = (k: number) => (k < 0.6 ? bez(c, k / 0.6) : (([x, , z]) => [x, 0.14, z] as V3)(bez(far, (k - 0.6) / 0.4)));
      const say = (p: V3, text: string, bad = false) => { const e = this.project([p[0], p[1] + 0.3, p[2]]); this.tags.push({ id: 'net', x: e[0], y: e[1], text, kind: bad ? 'shut' : 'packet', side: 'c' }); };
      const u = step(q.a, q.b, look.play);
      if (net && look.play >= q.a && op > 0.9 && (u < 1 || i === 2)) {
        if (ok) { const k = u < 0.55 ? ease(u / 0.5) : 1 - ease((u - 0.55) / 0.45), p = pill(along(k), GOLD); if (code2 && u >= 0.55) say(p, q.code); }
        else {
          // it reaches the shutter, knocks, and is sent back to the machine
          const k = u < 0.3 ? Math.pow(u / 0.3, 1.5) * 0.955 : mix(0.955, W > 10 ? 0.84 : 0.8, out(step(0.3, 0.62, u)));
          const p = bez(c, k); pill([p[0], p[1] + 0.05, p[2]], GOLD); hit = u > 0.28 && u < 0.5 ? Math.sin(((u - 0.28) / 0.22) * Math.PI) : 0;
        }
      } else if (!net && i === 1 && op > 0.9 && ((T > 2.1 && T < 2.85) || (T > 10.8 && T < 16.9))) { for (const k of [0, 1 / 3, 2 / 3]) pill(along(1 - ((look.play * 1.2 + k) % 1)), GOLD); }
      if (shut > 0.01 && lift > 0.05) {
        // a board rises out of the sill and carries the answer that came back
        const said = code2 && i === 2 && u > 0.3, bw = g.gap * 0.9;
        add('door', { m: mul(mul(put(g.run + 0.2 + hit * 0.09, v, F - 0.12), turnY(Math.PI / 2)), size(1, Math.max(0.02, shut * lift), 1)), color: BLACK, rough: 0.35, emit: 0.35, glass: 0.1, face: 'front', rect: [-bw / 2, 0, bw, 1.12], tex: this.paint('door' + i, `${said}${this.setup.sans}`, 640, (640 * 1.12) / bw, (c2, w, h) => { c2.fillStyle = BLACK; c2.fillRect(0, 0, w, h); if (said) { c2.textAlign = 'center'; const px = Math.min(h * 0.62, w * 0.5); this.text(c2, '403', w / 2, h * 0.5 + px * 0.36, px, 700, '#ffffff', false, -0.04); } }) });
      }
      if (op > 0.9 && (!look.part || look.part === 'gate')) {
        const e = this.project(end), side = W > 10 ? 'r' as const : 'l' as const, y = e[1];
        const told = !code2 || u > 0.3; // on the recorded rule, only once the 403 is back
        if (net) this.tags.push({ id: 'g' + i, x: e[0] + (W > 10 ? 14 : 0), y, text: q.host, note: ok ? (code2 && u >= 0.55 ? '200' : undefined) : told ? 'refused' : undefined, kind: ok || !told ? 'host' : 'shut', side });
      }
    }

    this.s.draw(it, this.vp, this.eye, [-0.55, 1.5, 0.8], Math.max(W, D) * 0.86);
    this.measure(op);
    return this.moving || this.busy;
  }
  /** A product's own mark in its own colours, scaled so its artwork fills the square. Only a mark that is a solid tile gets round corners. */
  private badge(c: CanvasRenderingContext2D, logo: HTMLImageElement, x: number, y: number, side: number) {
    const probe = sheet(64, 64, (p) => p.drawImage(logo, 0, 0, 64, 64)).getContext('2d')!.getImageData(0, 0, 64, 64).data;
    let near = 64, far = 0; for (let i = 0; i < 4096; i++) if (probe[i * 4 + 3] > 8) { near = Math.min(near, i % 64, i >> 6); far = Math.max(far, i % 64, i >> 6); }
    const full = (side * 64) / Math.max(1, far + 1 - near), shift = (near / 64) * full;
    c.save(); c.translate(x, y); c.scale(1, this.rise); if (probe[3] > 250) { c.beginPath(); c.roundRect(0, 0, side, side, side * 0.19); c.clip(); } c.drawImage(logo, -shift, -shift, full, full); c.restore();
  }
  private turn: { face?: MachineSetup['agent']; t: number } = { t: 1 };
  private inside(b: Box, g: CanvasRenderingContext2D, w: number) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); const k = '#0d0b14', m = '#5b576b';
    if (b === 'postgres') {
      this.text(g, 'orders', 40, 100, 74, 680, k, false, -0.04); g.strokeStyle = k; g.lineWidth = 5;
      const X = [40, 130, 480]; ['id', 'item', 'qty'].forEach((s, i) => this.text(g, s, X[i], 226, 50, 500, m)); g.beginPath(); g.moveTo(40, 252); g.lineTo(w - 40, 252); g.stroke();
      g.fillStyle = GOLD; g.fillRect(26, 270, w - 52, 116); ['1', 'oak table', '2'].forEach((s, i) => this.text(g, s, X[i], 350, 68, 660, k, false, -0.03));
    } else if (b === 'redis') {
      this.text(g, 'orders', 40, 100, 74, 680, k, false, -0.04); g.fillStyle = GOLD; g.fillRect(26, 150, w - 52, 260);
      ['[{ "id": 1,', '   "item": "oak table",', '   "qty": 2 }]'].forEach((s, i) => this.text(g, s, 42, 222 + i * 72, 40, 600, k, true, -0.05)); this.text(g, 'EX 30', 40, 500, 50, 500, m, true);
    } else {
      this.text(g, 'server.js', 40, 82, 50, 660, k, false, -0.03);
      ["const hit =", "  await cache.get('orders')", "rows = hit", "  ? JSON.parse(hit)", "  : (await db.query(", "      'select id, item, qty", "       from orders …')).rows"].forEach((s, i) => this.text(g, s, 40, 160 + i * 58, 34, 500, i === 1 || i === 4 ? VIOLET : k, true));
    }
  }
  private cover(b: Box, g: CanvasRenderingContext2D, w: number, on: boolean, told: number, busy: boolean) {
    g.fillStyle = BLACK; g.fillRect(0, 0, w, w);
    this.text(g, b, 44, 172, this.plan.W < 10 ? 138 : 116, 680, on ? '#ffffff' : '#8d88a3', false, -0.05);
    if (!on) return;
    g.fillStyle = busy ? GOLD : '#ffffff'; g.beginPath(); g.arc(w - 44, 44, 18, 0, 7); g.fill();
    if (!told) return;
    if (this.plan.W < 10) {
      if (b !== 'app') { g.fillStyle = GOLD; g.fillRect(24, 350, w - 48, 200); }
      this.text(g, b === 'app' ? (told === 1 ? '201' : '200') : b === 'redis' ? '1 row' : 'oak table', 46, 492, b === 'app' ? 190 : 138, 700, b === 'app' ? '#ffffff' : BLACK, false, -0.055); return;
    }
    if (b === 'app') { this.text(g, told === 1 ? 'POST 201' : 'GET 200', 44, 420, 104, 680, '#ffffff', false, -0.045); this.text(g, ['oak table saved', 'from postgres', 'from redis'][told - 1], 46, 520, 70, 480, '#c4bfd6', false, -0.03); return; }
    g.fillStyle = GOLD; g.fillRect(28, 400, w - 56, 150);
    if (b === 'postgres') this.text(g, '#1 oak table x2', 48, 502, 76, 680, BLACK, false, -0.05, w - 96); else this.text(g, 'orders, 1 row', 52, 504, 80, 680, BLACK, false, -0.045, w - 104);
  }
  private mem: Record<string, number> = {};
  private lerp(k: string, to: number, dt: number, speed: number) {
    const v = this.mem[k] ?? to, n = Math.abs(to - v) < 0.002 ? to : v + (to - v) * (1 - Math.exp(-dt * speed)); this.mem[k] = n; if (n !== to) this.busy = true; return n;
  }
  private busy = false; private eye: V3 = [0, 0, 1];
  private view(c: { to: V3; d: number; yaw: number; pitch: number }): [M4, V3] {
    const e: V3 = [c.to[0] + Math.sin(c.yaw) * Math.cos(c.pitch) * c.d, c.to[1] + Math.sin(c.pitch) * c.d, c.to[2] + Math.cos(c.yaw) * Math.cos(c.pitch) * c.d];
    return [mul(persp(0.34, this.w / this.h, 1, 140), lookAt(e, c.to)), e];
  }
  /** Everything that must stay in the picture, for the whole machine or one opened part. */
  private frame(part: MachinePart | null): { pts: V3[]; yaw: number; pitch: number; pad: number } {
    const P = this.plan, { W, D } = P, box = (x: number, z: number, w: number, d: number, y0: number, y1: number): V3[] => [[x - w / 2, y0, z - d / 2], [x + w / 2, y0, z - d / 2], [x - w / 2, y0, z + d / 2], [x + w / 2, y0, z + d / 2], [x - w / 2, y1, z - d / 2], [x + w / 2, y1, z - d / 2], [x - w / 2, y1, z + d / 2], [x + w / 2, y1, z + d / 2]];
    const tilt = 1.86 - Math.PI / 2, ly = H + Math.cos(tilt) * D, lz = -D / 2 - Math.sin(tilt) * D;
    if (part === 'terminal') return { pts: [[-W / 2, H, -D / 2], [W / 2, H, -D / 2], [-W / 2, ly, lz], [W / 2, ly, lz]], yaw: 0, pitch: 0.24, pad: 10 };
    if (part === 'image') return { pts: box(P.stack[0] + 0.9, P.stack[1], P.stack[2] + 1.8, P.stack[3], F, 4), yaw: 0.32, pitch: 0.42, pad: 24 };
    if (part === 'app' || part === 'redis' || part === 'postgres') return { pts: box(P.at[part][0], P.at[part][1], P.mod * 1.5, P.mod * 1.4, F - 0.4, 2.0), yaw: -0.1, pitch: 0.84, pad: 24 };
    if (part === 'gate' && W < 10) return { pts: [...box(P.gate.x, D / 2 - 1.2, 3.6, 2.4, 0, 1.4), [P.gate.x - 5.3, 0, D / 2 + 0.6], [P.gate.x - 1.5, 0, D / 2 + 2.5]], yaw: 0, pitch: 0.72, pad: 8 };
    if (part === 'gate') { const a = this.gatePoint(-0.4, 0), b = this.gatePoint(P.gate.run + 2.4, 0); return { pts: box((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, P.gate.gap * 4, P.gate.run + 3, 0, 1.4), yaw: P.gate.a ? 0.1 : -0.35, pitch: 0.7, pad: 30 }; }
    if (part === 'agent') return { pts: box(P.agent[0], P.agent[1], P.agent[2] * 1.5, P.agent[3] * 1.7, 0, 1.4), yaw: -0.2, pitch: 0.75, pad: 40 };
    if (part === 'size') return { pts: box((P.cpu[0] + P.mem[0]) / 2, P.cpu[1], Math.abs(P.mem[0] - P.cpu[0]) + 3.4, 3, 0, 1.4), yaw: -0.1, pitch: 0.8, pad: 30 };
    const pts = [...box(0, 0, W, D, 0, H), [-W / 2, ly, lz] as V3, [W / 2, ly, lz] as V3];
    if (W > 10) pts.push([W / 2 + 0.95, 0, D / 2 + 2.3]); else pts.push(this.gatePoint(P.gate.run + 2.95, 0));
    return { pts, yaw: P.yaw, pitch: P.pitch, pad: P.gate.a ? 12 : 8 };
  }
  private aim(look: Look, dt: number) {
    const f = this.frame(look.part), yaw = f.yaw + look.yaw, pitch = Math.min(1.35, Math.max(0.12, f.pitch + look.pitch));
    const { l, r, t, b } = this.inset, L = l + f.pad, R = this.w - r - f.pad, Tp = t + f.pad, B = this.h - b - f.pad;
    const right = this.plan.W > 10 && (!look.part || look.part === 'gate') ? look.part ? 235 : this.aside ? this.aside - 90 : 205 : 0;
    const c = { to: [0, 1, 0] as V3, d: 40, yaw, pitch };
    for (let k = 0; k < 7; k++) {
      const [vp] = this.view(c); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of f.pts) { const q = at(vp, p), X = (q[0] * 0.5 + 0.5) * this.w, Y = (0.5 - q[1] * 0.5) * this.h; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      const s = Math.max((x1 - x0) / (R - L - right), (y1 - y0) / (B - Tp)); c.d *= s;
      const px = (2 * Math.tan(0.17) * c.d) / this.h, dx = ((x0 + x1) / 2 - (this.w / 2) - ((L + R - right) / 2 - this.w / 2) * 1) * px / s, dy = ((y0 + y1) / 2 - (Tp + B) / 2) * px / s;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
      c.to = [c.to[0] + cy * dx + sy * sp * dy, c.to[1] - cp * dy, c.to[2] - sy * dx + cy * sp * dy];
    }
    const k = this.cam.ready ? 1 - Math.exp(-dt * 5.5) : 1, q = this.cam; q.ready = true;
    const gapd = Math.abs(q.d - c.d) + Math.abs(q.yaw - c.yaw) + Math.abs(q.pitch - c.pitch) + Math.hypot(q.to[0] - c.to[0], q.to[1] - c.to[1], q.to[2] - c.to[2]);
    q.to = q.to.map((v, i) => mix(v, c.to[i], k)) as V3; q.d = mix(q.d, c.d, k); q.yaw = mix(q.yaw, c.yaw, k); q.pitch = mix(q.pitch, c.pitch, k);
    this.moving = gapd > 0.004;
    [this.vp, this.eye] = this.view(q);
  }
  project(p: V3): [number, number] { const q = at(this.vp, p); return [(q[0] * 0.5 + 0.5) * this.w, (0.5 - q[1] * 0.5) * this.h]; }
  private measure(op: number) {
    const P = this.plan, D = P.D, W = P.W, tilt = 1.86 - Math.PI / 2, s = this.spots;
    const rect = (pts: V3[]): Spot => { const q = pts.map((p) => this.project(p)), x = q.map((a) => a[0]), y = q.map((a) => a[1]); return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) }; };
    const flat = (x: number, z: number, w: number, d: number, y: number): Spot => rect([[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x, F, z + d / 2]]);
    const px = -W / 2 + 0.95;
    s.power = rect([[px - 0.3, H / 2 - 0.3, D / 2], [px + 0.3, H / 2 + 0.3, D / 2]]);
    if (op < 0.9) { this.spots = { power: s.power }; return; }
    s.terminal = rect([[-W / 2, H, -D / 2], [W / 2, H, -D / 2], [-W / 2, H + Math.cos(tilt) * D, -D / 2 - Math.sin(tilt) * D], [W / 2, H + Math.cos(tilt) * D, -D / 2 - Math.sin(tilt) * D]]);
    s.image = flat(...P.stack, 1.6); s.agent = flat(...P.agent, 0.6);
    for (const b of ['redis', 'postgres', 'app'] as Box[]) s[b] = flat(P.at[b][0], P.at[b][1], P.mod, P.mod, 0.95);
    const a = P.cpu, m = P.mem; s.size = flat(a[0], a[1], 1.9, 2, 0.4); void m;
    const g0 = this.gatePoint(-0.3, -P.gate.gap * 1.6, 0.9), g1 = this.gatePoint(P.gate.run + 0.3, P.gate.gap * 1.6, 0.2); s.gate = rect([g0, g1, [g0[0], 0.2, g1[2]], [g1[0], 1.1, g0[2]]]);
  }
}
