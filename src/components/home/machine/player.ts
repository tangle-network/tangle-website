import { Renderer } from './gl';
import { MachineScene, type MachinePart, type MachineSetup } from './scene';
import { CHAPTERS, END, NET } from './timeline';

export type Stage = {
  root: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement; tags: HTMLElement;
  /** Read at every frame, because these appear only once the machine is running. */
  find: { range(): HTMLInputElement | null; steps(): HTMLElement | null; said(): HTMLElement | null; spot(part: MachinePart): HTMLElement | null };
  /** The machine can no longer be drawn: show the picture. */ failed(): void;
};
export const START = 0.16, PHONE = 720;
const SHARP = [2, 1.5, 1], REST = 3.6;

/** Plays the recording on the machine. It draws only while something moves and only while it is on screen. */
export class Player {
  play = 0; part: MachinePart | null = null; hover: MachinePart | null = null; yaw = 0; pitch = 0; off = false;
  /** Where the recording starts again after its last frame. */ from = START;
  private scene!: MachineScene; private scenes: Partial<Record<'wide' | 'tall', MachineScene>> = {}; private tall = false; private lid = 0.36; private want = 0.36; private seen = false; private until = 0; private rewind = false; private resting = false;
  private timer = 0; private raf = 0; private was = 0; private dirty = true; private inView = false; private alive = true; private level = 0; private span = 0; private frames = 0; private slow = 0;
  private tagged = new Map<string, HTMLElement>(); private placed = new WeakMap<HTMLElement, string>(); private undo: (() => void)[] = [];

  /** Undefined where this computer could not draw it smoothly. The picture stays up instead. */
  static async start(on: Stage, setup: MachineSetup) {
    const [renderer] = await Promise.all([Renderer.start(on.canvas), ...[`600 20px ${setup.sans}`, `450 20px ${setup.mono}`, `600 20px ${setup.mono}`].map((font) => document.fonts.load(font).catch(() => []))]);
    if (!renderer) return undefined;
    const player = new Player(on, renderer, setup);
    return player.rehearse() ? player : undefined;
  }
  private constructor(private on: Stage, private renderer: Renderer, private setup: MachineSetup) {
    const ratio = Math.min(2, Math.max(1.5, devicePixelRatio)); this.level = SHARP.findIndex((x) => x <= ratio);
    this.fit();
  }
  /** Draw the finished machine unseen, to prepare every surface and to time this computer. */
  private rehearse() {
    const { renderer } = this; this.play = END; this.lid = this.want = 1; this.draw(1); renderer.settle();
    for (;;) {
      this.draw(0); const took = renderer.settle();
      if (took < 20) break;
      if (this.level === SHARP.length - 1) { if (took > 45) return false; break; }
      this.sharpen(this.level + 1);
    }
    const { stage, canvas } = this.on, box = stage.getBoundingClientRect(), shown = box.top < innerHeight * 0.75 && box.bottom > 0;
    // A reader who is already here sees the picture come alive; anyone else sees the lid open as they arrive.
    if (shown) this.seen = true; else { this.play = 0; this.lid = this.want = 0.36; }
    const size = new ResizeObserver(() => this.fit()), view = new IntersectionObserver(([e]) => { this.inView = e.isIntersecting; this.dirty = true; this.was = 0; this.wake(); }), near = () => this.approach();
    const lost = (e: Event) => { e.preventDefault(); this.fail(); };
    size.observe(stage); view.observe(stage); addEventListener('scroll', near, { passive: true }); canvas.addEventListener('webglcontextlost', lost);
    this.undo.push(() => { size.disconnect(); view.disconnect(); removeEventListener('scroll', near); canvas.removeEventListener('webglcontextlost', lost); });
    near(); if (this.seen) this.rest(REST);
    return true;
  }
  stop() { this.alive = false; cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.undo.forEach((f) => f()); }
  private fail() { this.stop(); this.on.tags.replaceChildren(); this.on.failed(); }

  configure(setup: MachineSetup) { this.setup = setup; this.scene.configure(setup); this.touch(); }
  touch() { this.dirty = true; this.wake(); }
  /** Move to a moment and carry on from it, or stop at `until`, or stay there. */
  seek(play: number, { until = 0, stay = false } = {}) {
    clearTimeout(this.timer); this.play = play; this.until = until; this.rewind = false; this.resting = stay; this.seen = true; this.want = 1; this.off = false; this.touch();
  }
  open(part: MachinePart | null) {
    this.part = part; this.yaw = this.pitch = 0; this.reserve();
    if (!part && this.resting && this.play >= END) this.rest(REST);
    this.touch();
  }
  power(on: boolean) { this.off = !on; if (on) this.seek(this.play); else { clearTimeout(this.timer); this.seen = true; } this.touch(); }

  private rest(seconds: number) {
    clearTimeout(this.timer); this.resting = true;
    if (seconds < 60) this.timer = window.setTimeout(() => { this.resting = false; if (this.play >= END) this.rewind = true; this.wake(); }, seconds * 1000);
  }
  private advance(dt: number) {
    if (this.rewind) { this.play = Math.max(this.from, this.play - (dt * END) / 0.9); if (this.play <= this.from) this.rewind = false; return; }
    const stop = this.until || END; this.play = Math.min(stop, this.play + dt);
    if (this.play < stop) return;
    this.until = 0;
    // an opened part stays as it is while it is being read; the network tries its three sites again
    if (this.part === 'gate') this.from = NET;
    this.rest(this.part && this.part !== 'gate' ? Infinity : REST);
  }
  private wake() { if (!this.raf && this.alive && this.inView) this.raf = requestAnimationFrame(this.frame); }
  private frame = (now: number) => {
    this.raf = 0; if (!this.alive) return;
    const gap = this.was ? (now - this.was) / 1000 : 0, dt = Math.min(0.05, gap || 0.016), goal = this.off ? 0 : this.want; this.was = now;
    if (this.lid !== goal) this.lid = this.lid < goal ? Math.min(goal, this.lid + dt / 1.5) : Math.max(goal, this.lid - dt / 1.5);
    const running = () => !this.off && !this.resting && this.lid > 0.3;
    const moved = running(); if (moved) this.advance(dt);
    this.draw(dt);
    if (moved && gap) this.time(gap);
    if (this.dirty || running() || this.lid !== (this.off ? 0 : this.want)) this.wake(); else this.was = 0;
  };
  /** Fewer pixels when frames run long, and the picture when even that is not enough. */
  private time(gap: number) {
    this.span += Math.min(gap, 0.5); if (++this.frames < 40) return;
    const mean = this.span / this.frames, last = this.level === SHARP.length - 1; this.span = this.frames = 0;
    this.slow = mean > (last ? 0.05 : 0.0225) ? this.slow + 1 : 0;
    if (this.slow < 2) return;
    this.slow = 0; if (last) this.fail(); else { this.sharpen(this.level + 1); this.touch(); }
  }
  private sharpen(level: number) { this.level = level; this.renderer.soften(level > 1 ? 8 : 16); this.fit(); }
  private fit() {
    if (!this.alive) return;
    const { root, stage, canvas } = this.on, tall = root.clientWidth < PHONE;
    this.tall = tall; this.scene = this.scenes[tall ? 'tall' : 'wide'] ??= new MachineScene(this.renderer, canvas, tall, this.setup); this.scene.configure(this.setup);
    this.scene.resize(stage.clientWidth, stage.clientHeight, SHARP[this.level]); this.reserve();
    this.draw(0); this.touch();
  }
  /** Keep the machine clear of the options, and of what an opened part says about itself. */
  private reserve() {
    const { root, stage } = this.on, box = stage.getBoundingClientRect(), aside = root.querySelector<HTMLElement>('.machine-options')!.getBoundingClientRect();
    const beside = !this.tall && aside.top < box.bottom - 80 ? box.right - aside.left : 0;
    this.scene.aside = beside; this.scene.inset = { l: 0, r: this.part && !this.tall ? Math.max(beside, 400) : 0, t: 0, b: this.tall && this.part ? 300 : 0 };
  }
  private approach() {
    if (this.seen) return;
    const box = this.on.stage.getBoundingClientRect(), shown = (Math.min(innerHeight, box.bottom) - Math.max(0, box.top)) / Math.min(box.height, innerHeight);
    this.want = Math.max(this.want, Math.min(1, Math.max(0, (shown - 0.25) / 0.45))); if (this.want >= 1) this.seen = true; this.touch();
  }

  private draw(dt: number) {
    const { scene, on, part } = this;
    this.dirty = scene.draw({ play: this.play, open: this.lid, part, hover: this.hover, yaw: this.yaw, pitch: this.pitch, stopped: this.off }, dt);
    this.label();
    const range = on.find.range(), steps = on.find.steps(), said = on.find.said();
    if (range) range.value = String(this.play);
    if (said && said.textContent !== scene.say) said.textContent = scene.say;
    if (steps) {
      steps.style.setProperty('--at', String(this.play / END)); const now = String(CHAPTERS.reduce((n, c, i) => (this.play >= c.at ? i : n), 0));
      if (steps.dataset.now !== now) { steps.dataset.now = now; steps.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(String(i) === now))); }
    }
    for (const id of ['terminal', 'image', 'redis', 'postgres', 'app', 'agent', 'size', 'gate', 'power'] as MachinePart[]) {
      const node = on.find.spot(id), at = scene.spots[id]; if (!node) continue;
      const show = !!at && !part; if (node.hidden === show) node.hidden = !show; if (!at) continue;
      const w = id === 'power' ? Math.max(44, at.w) : at.w, h = id === 'power' ? w : at.h, place = `translate(${(at.x + (at.w - w) / 2).toFixed(1)}px,${(at.y + (at.h - h) / 2).toFixed(1)}px)|${w.toFixed(1)}px|${h.toFixed(1)}px`;
      if (this.placed.get(node) !== place) { this.placed.set(node, place); [node.style.transform, node.style.width, node.style.height] = place.split('|'); }
    }
  }
  private label() {
    const list = this.scene.tags, room = this.on.stage.clientWidth - 8, seen = new Set<string>();
    for (const tag of list) {
      seen.add(tag.id); let node = this.tagged.get(tag.id);
      if (!node) { node = document.createElement('span'); node.append(document.createElement('b'), document.createElement('i')); this.on.tags.append(node); this.tagged.set(tag.id, node); }
      const look = `machine-tag machine-${tag.kind} machine-${tag.side}`, says = `${look}|${tag.text}|${tag.note ?? ''}`;
      if (node.dataset.says !== says) { node.dataset.says = says; node.className = look; node.firstChild!.textContent = tag.text; node.lastChild!.textContent = tag.note ?? ''; node.dataset.wide = String(node.offsetWidth); }
      const wide = +(node.dataset.wide ?? 0), x = tag.side === 'c' ? Math.max(wide / 2 + 8, Math.min(room - wide / 2, tag.x)) : tag.side === 'r' ? Math.min(room - wide, tag.x) : Math.max(wide + 20, tag.x);
      node.style.transform = `translate(${x.toFixed(1)}px,${tag.y.toFixed(1)}px)`;
    }
    for (const [id, node] of this.tagged) if (!seen.has(id)) { node.remove(); this.tagged.delete(id); }
  }
}
