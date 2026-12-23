/* A small WebGL2 renderer: rounded solids, bent cables, one soft shadow, one studio light.
   Near things are drawn first and the page's shadow last, so a covered pixel is not shaded twice, and the shadow map is drawn
   again only when something that casts a shadow has moved. */
export type M4 = Float32Array;
export type V3 = [number, number, number];

export const mul = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
};
export const move = (x: number, y: number, z: number): M4 =>
  new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const size = (x: number, y: number, z: number): M4 =>
  new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
export const turnX = (a: number): M4 => {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
};
export const turnY = (a: number): M4 => {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
};
export const at = (m: M4, p: V3): V3 => {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [
    (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w,
    (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w,
    (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w,
  ];
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const lookAt = (eye: V3, to: V3, up: V3 = [0, 1, 0]): M4 => {
  const z = unit(sub(eye, to)), x = unit(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
};
export const persp = (fov: number, aspect: number, n: number, f: number): M4 => {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
};
const ortho = (s: number, n: number, f: number): M4 =>
  new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);

/* ---------- solids ---------- */
type Prof = [inset: number, y: number, ni: number, ny: number][];
export type Geo = { v: number[]; i: number[] };

const arc = (ci: number, cy: number, r: number, a0: number, a1: number, n: number): Prof => {
  const out: Prof = [];
  for (let k = 0; k <= n; k++) {
    const a = a0 + ((a1 - a0) * k) / n;
    // ni points outwards from the solid along the outline normal
    out.push([ci - Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
  }
  return out;
};

/** Sweep a profile round a rounded rectangle. `notch` cuts a doorway through the right wall. */
const sweep = (w: number, d: number, r: number, prof: Prof, capTop?: number, capBottom?: number, notch?: { z: number; half: number; y: number }): Geo => {
  const v: number[] = [], ix: number[] = [];
  const st: { sx: number; sz: number; nx: number; nz: number; z?: number; cut?: boolean }[] = [];
  const N = 10;
  const corners: [number, number, number][] = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  for (const [sx, sz, q] of corners)
    for (let k = 0; k <= N; k++) {
      const a = ((q + k / N) * Math.PI) / 2;
      st.push({ sx, sz, nx: Math.cos(a), nz: Math.sin(a) });
    }
  if (notch) {
    // the straight run between the last corner (1,-1) and the first (1,1)
    const { z, half } = notch;
    for (const [zz, cut] of [[z - half, false], [z - half, true], [z + half, true], [z + half, false]] as [number, boolean][])
      st.push({ sx: 1, sz: 0, nx: 1, nz: 0, z: zz, cut });
  }
  const n = st.length, m = prof.length;
  for (const s of st)
    for (const [o, y, ni, ny] of prof) {
      const rr = Math.max(r - o, 0.0001);
      const px = s.sx * (w / 2 - o - rr) + s.nx * rr;
      const pz = s.z !== undefined ? s.z : s.sz * (d / 2 - o - rr) + s.nz * rr;
      v.push(px, s.cut ? Math.min(y, notch!.y) : y, pz, s.nx * ni, s.cut && y > notch!.y ? 1 : ny, s.nz * ni);
    }
  for (let a = 0; a < n; a++) {
    const b = (a + 1) % n;
    for (let k = 0; k < m - 1; k++) {
      const p = a * m + k, q = b * m + k;
      ix.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const cap = (k: number, ny: number) => {
    const y = prof[k][1], base = v.length / 6;
    v.push(0, y, 0, 0, ny, 0);
    for (let a = 0; a < n; a++) { const o = (a * m + k) * 6; v.push(v[o], y, v[o + 2], 0, ny, 0); }
    for (let a = 0; a < n; a++) ix.push(base, base + 1 + a, base + 1 + ((a + 1) % n));
  };
  if (capTop !== undefined) cap(capTop, 1);
  if (capBottom !== undefined) cap(capBottom, -1);
  return { v, i: ix };
};

export const solid = (w: number, h: number, d: number, r: number, b: number): Geo => {
  b = Math.min(b, h / 2 - 1e-4);
  const p: Prof = [...arc(b, b, b, -Math.PI / 2, 0, 5), ...arc(b, h - b, b, 0, Math.PI / 2, 5)];
  return sweep(w, d, r, p, p.length - 1, 0);
};
export const tray = (w: number, h: number, d: number, r: number, b: number, wall: number, floor: number, notch?: { z: number; half: number; y: number }): Geo => {
  const lip = Math.min(b, wall / 2);
  const p: Prof = [
    ...arc(b, b, b, -Math.PI / 2, 0, 5),
    ...arc(lip, h - lip, lip, 0, Math.PI / 2, 5),
    ...arc(wall - lip, h - lip, lip, Math.PI / 2, Math.PI, 5),
    [wall, floor, -1, 0], [wall, floor, 0, 1], [wall + 0.02, floor, 0, 1],
  ];
  return sweep(w, d, r, p, p.length - 1, 0, notch);
};
export const tubeGeo = (seg = 56, side = 12): Geo => {
  const v: number[] = [], ix: number[] = [];
  for (let a = 0; a <= seg; a++)
    for (let k = 0; k <= side; k++) { v.push(a / seg, (k / side) * Math.PI * 2, 0, 0, 1, 0); }
  for (let a = 0; a < seg; a++)
    for (let k = 0; k < side; k++) {
      const p = a * (side + 1) + k, q = p + side + 1;
      ix.push(p, p + 1, q, q, p + 1, q + 1);
    }
  return { v, i: ix };
};
export const bez = (p: V3[], t: number): V3 => {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [0, 1, 2].map((k) => a * p[0][k] + b * p[1][k] + c * p[2][k] + d * p[3][k]) as V3;
};

/* ---------- shaders ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
uniform mat4 uM,uVP,uL; uniform vec3 uShear; uniform int uKind; uniform vec3 uB[4]; uniform float uR;
out vec3 vW,vN,vO,vON; out vec4 vS; out float vT;
void main(){
  vec4 w; vec3 n; vO=aP; vON=aN; vT=0.;
  if(uKind==1){
    float t=aP.x,u=1.-t; vT=t;
    vec3 c=u*u*u*uB[0]+3.*u*u*t*uB[1]+3.*u*t*t*uB[2]+t*t*t*uB[3];
    vec3 g=normalize(u*u*(uB[1]-uB[0])+2.*u*t*(uB[2]-uB[1])+t*t*(uB[3]-uB[2])+vec3(1e-5));
    vec3 s=normalize(cross(g,abs(g.y)>.95?vec3(0,0,1):vec3(0,1,0))),q=cross(s,g);
    n=cos(aP.y)*s+sin(aP.y)*q; w=uM*vec4(c+n*uR,1.); n=mat3(uM)*n;
  } else {
    vec3 p=aP; vec3 nn=aN;
    // wedge: the top rises towards the back
    if(uShear.x!=0. && p.y>uShear.y){ p.y+=uShear.x*(uShear.z-p.z); if(aN.y>.01) nn=normalize(vec3(aN.x,aN.y,aN.z+uShear.x*aN.y)); }
    w=uM*vec4(p,1.); n=transpose(inverse(mat3(uM)))*nn;
  }
  vW=w.xyz; vN=n; vS=uL*(w+vec4(normalize(n)*.035,0.)); gl_Position=uVP*w;
}`;
const LIGHT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vO,vON; in vec4 vS; in float vT; out vec4 o;
uniform vec3 uEye,uSun,uColor,uColor2; uniform float uRough,uMetal,uEmit,uAlpha,uGlass; uniform int uTaps; uniform vec2 uDisk[16];
uniform sampler2D uTex; uniform int uTexOn; uniform vec4 uRect; uniform sampler2DShadow uShadow;
uniform int uNB; uniform vec4 uBox[12]; uniform vec2 uBoxY[12]; uniform vec4 uCase; uniform vec2 uCaseY; uniform vec2 uPulse; uniform int uInk,uCalm;
float rb(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float shade(vec3 n,float wide){
  vec3 s=vS.xyz/vS.w*.5+.5; if(s.z>1.||s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.;
  s.z-=.0012+.0022*(1.-max(dot(n,uSun),0.)); float a=0.;
  for(int i=0;i<uTaps;i++) a+=texture(uShadow,vec3(s.xy+uDisk[i]*wide,s.z));
  return a/float(uTaps);
}
float occ(vec3 p,vec3 n){
  float a=1.;
  for(int i=0;i<uNB;i++){
    float d=max(rb(p.xz-uBox[i].xy,uBox[i].zw,.2),0.); float top=uBoxY[i].y,bot=uBoxY[i].x;
    float hh=max(top-bot,.05); float up=smoothstep(top+.02,bot,p.y);
    a*=1.-.62*exp(-d/(.10+.28*min(hh,1.2)))*up*smoothstep(-.02,.02,p.y-bot+.02);
  }
  float e=-rb(p.xz-uCase.xy,uCase.zw,.5);
  if(e>-.02&&p.y<uCaseY.y) a*=1.-.5*exp(-max(e,0.)/.5)*smoothstep(uCaseY.y,uCaseY.x,p.y);
  return a;
}
float box(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h;float d=length(max(q,0.))+min(max(q.x,q.y),0.);return 1.-smoothstep(-r,r,d);}
vec3 env(vec3 d,float r){
  float v=mix(.30,.92,smoothstep(-.35,.55,d.y)); float k=.06+r*1.1;
  if(d.y>.02){vec2 p=d.xz/d.y; v+=1.5*box(p,vec2(-.35,-.55),vec2(1.15,.42),k)*(1.-.55*r); v+=.7*box(p,vec2(1.9,.5),vec2(.22,1.6),k)*(1.-.6*r);}
  if(d.x<-.05){vec2 p=d.yz/-d.x; v+=.75*box(p,vec2(.7,.3),vec2(.4,1.3),k)*(1.-.6*r);}
  return vec3(v)*vec3(.985,.985,1.);
}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
`;
const SOLID = LIGHT + `void main(){
  vec3 n=normalize(vN),v=normalize(uEye-vW);
  float ink=1.; vec3 alb=lin(uColor); float em=uEmit; float rough=uRough;
  if(uPulse.y>0.){float b=smoothstep(uPulse.y,uPulse.y*.35,abs(vT-uPulse.x));alb=mix(alb,lin(uColor2),b);em=max(em,b*.55);}
  if(uTexOn>0){
    vec2 q=uTexOn==1?vO.xz:vO.xy; float f=uTexOn==1?vON.y:vON.z;
    vec2 uv=(q-uRect.xy)/uRect.zw; if(uTexOn==2) uv.y=1.-uv.y;
    vec4 t=texture(uTex,uv); vec2 e=step(0.,uv)*step(uv,vec2(1.)); float k=t.a*e.x*e.y*smoothstep(.6,.9,f);
    alb=mix(alb,lin(t.rgb/max(t.a,.001)),k); if(uInk>0) ink=k;
  }
  if(uMetal>.3) alb*=mix(1.16,.80,smoothstep(-8.,8.,vW.x-vW.y*.9+vW.z*.35)); float s=shade(n,.0045); if(uCalm>0) s=mix(.55,s,smoothstep(.3,.9,n.y)); float a=occ(vW,n); float nl=max(dot(n,uSun),0.)*s;
  float sky=mix(.34,.60,n.y*.5+.5)+.08*max(-n.x,0.)+.12*max(n.z,0.);
  vec3 f0=mix(vec3(.04*(1.-.85*rough)),alb,uMetal); vec3 r=reflect(-v,n);
  vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-max(dot(n,v),0.),5.);
  vec3 h=normalize(uSun+v); float aa=rough*rough+.02; float nh=max(dot(n,h),0.); float D=aa*aa/(3.1416*pow(nh*nh*(aa*aa-1.)+1.,2.));
  vec3 c=alb*(1.-uMetal)*(sky*a+nl*.44) + env(r,rough)*F*a*mix(.45,1.,s)*(1.-.45*rough) + F*D*nl*.25;
  c=mix(c,alb+env(r,.05)*F*.55*uGlass,clamp(em,0.,1.));
  c=c/(1.+max(c-.85,0.)*.7);
  o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.)*uAlpha*ink;
}`;
const GROUND = LIGHT + `void main(){ // the page under the machine
  vec2 h=uCase.zw+.24; float d=max(rb(vW.xz-uCase.xy,h,.6),0.);
  if(d>9.){o=vec4(0.);return;}
  float e=max(rb(vW.xz-uCase.xy-vec2(1.1,.8),h-.3,1.2),0.), s=1.-shade(vec3(0,1,0),.016);
  float a=.42*exp(-d/.09)+.10*exp(-d/.45)+.17*exp(-e/1.1)*smoothstep(-.6,1.6,vW.x*.6+vW.z+uCase.w*.2)+s*.16*exp(-d/2.6);
  a=clamp(a,0.,.8); a=max(a-.004,0.)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.007*step(.002,a); a=max(a,0.);
  o=vec4(vec3(.05,.047,.06)*a,a);
}`;
const DFS = `#version 300 es
precision highp float; in vec3 vW,vN,vO,vON; in vec4 vS; in float vT; void main(){}`;


export type Mesh = { vao: WebGLVertexArrayObject; n: number };
export type Tex = { t: WebGLTexture; w: number; h: number };
export type Item = {
  mesh: Mesh; m?: M4; color?: string; color2?: string; rough?: number; metal?: number; emit?: number; glass?: number;
  tex?: Tex; face?: 'top' | 'front'; rect?: [number, number, number, number];
  wedge?: V3; cable?: V3[]; radius?: number; pulse?: [number, number]; alpha?: number; cast?: boolean;
  /** Only the printed parts of the texture are drawn. */ ink?: boolean;
  /** Thin stacked edges take no fine shadow. */ calm?: boolean;
  /** A large surface behind the rest, drawn after what covers it. */ behind?: boolean;
};
const NONE = move(0, 0, 0);
const rgb: Record<string, V3> = {};
const hex = (s: string): V3 => (rgb[s] ||= [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16) / 255) as V3);
type Uniforms = Record<string, WebGLUniformLocation | null>;
type Program = { p: WebGLProgram; u: Uniforms };

export class Renderer {
  private solid!: Program; private page!: Program; private depth!: Program;
  private map: WebGLTexture; private frame: WebGLFramebuffer; private side = 2048; private mapped = 0;
  private plane: Mesh; private blank: WebGLTexture; private aniso: number; private ext: EXT_texture_filter_anisotropic | null;
  private disk = new Float32Array(32); private taps = 0;
  boxes: { x: number; z: number; hw: number; hd: number; y0: number; y1: number }[] = [];
  room = { x: 0, z: 0, hw: 5, hd: 3, y0: 0.3, y1: 1 };

  /** Undefined where the browser has no WebGL 2, or would draw it without a graphics chip. */
  static async start(canvas: HTMLCanvasElement): Promise<Renderer | undefined> {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
    if (!gl) return undefined;
    const r = new Renderer(gl);
    try { await r.compile(); } catch { return undefined; }
    return r;
  }
  private constructor(readonly gl: WebGL2RenderingContext) {
    this.soften(16);
    this.ext = gl.getExtension('EXT_texture_filter_anisotropic');
    this.aniso = this.ext ? Math.min(8, gl.getParameter(this.ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    this.map = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.side, this.side);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    this.frame = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0);
    gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.blank = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    this.plane = this.mesh({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 2, 1, 0, 3, 2] });
  }
  /** Compile beside the page's own work where the browser can, and read the result only when it is ready. */
  private async compile() {
    const gl = this.gl, later = gl.getExtension('KHR_parallel_shader_compile');
    const made = [SOLID, GROUND, DFS].map((source) => {
      const p = gl.createProgram()!;
      for (const [kind, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, source]] as [number, string][]) {
        const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.linkProgram(p); return p;
    });
    if (later) while (!made.every((p) => gl.isContextLost() || gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) await new Promise((done) => setTimeout(done, 16));
    [this.solid, this.page, this.depth] = made.map((p) => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('This browser could not build the drawing program.');
      const u: Uniforms = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let k = 0; k < n; k++) { const a = gl.getActiveUniform(p, k)!; u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    });
  }
  /** How many samples soften a shadow's edge: 16, or 8 on a slower computer. */
  soften(n: number) { this.taps = n; for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996; this.disk.set([r * Math.cos(a), r * Math.sin(a)], i * 2); } }
  mesh(g: Geo): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: g.i.length };
  }
  texture(src: HTMLCanvasElement, old?: Tex): Tex {
    const gl = this.gl, same = old && old.w === src.width && old.h === src.height;
    if (old && !same) gl.deleteTexture(old.t);
    const t = same ? old.t : gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (same) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else {
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(src.width, src.height))), gl.RGBA8, src.width, src.height);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (this.ext) gl.texParameterf(gl.TEXTURE_2D, this.ext.TEXTURE_MAX_ANISOTROPY_EXT, this.aniso);
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    return { t, w: src.width, h: src.height };
  }
  private one(u: Uniforms, it: Item) {
    const gl = this.gl;
    gl.uniformMatrix4fv(u.uM, false, it.m || NONE); gl.uniform3fv(u.uShear, it.wedge || [0, 0, 0]); gl.uniform1i(u.uKind, it.cable ? 1 : 0);
    if (it.cable) { gl.uniform3fv(u.uB, it.cable.flat()); gl.uniform1f(u.uR, it.radius || 0.05); }
    gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  /** One number for everything that casts a shadow: the same number means the same shadow map. */
  private casting(list: Item[]) {
    let h = 7; const eat = (x: number) => { h = (Math.imul(h, 31) + Math.round(x * 4096)) | 0; };
    for (const it of list) { eat(it.mesh.n); (it.m ?? NONE).forEach(eat); it.cable?.forEach((p) => p.forEach(eat)); eat(it.radius ?? 0); eat(it.wedge?.[1] ?? 0); }
    return h || 1;
  }
  draw(items: Item[], vp: M4, eye: V3, sun: V3, reach: number) {
    const gl = this.gl, S = unit(sun), L = mul(ortho(reach, 1, 60), lookAt([S[0] * 30, 1 + S[1] * 30, S[2] * 30], [0, 1, 0]));
    const shown = items.filter((it) => (it.alpha ?? 1) > 0.003), casts = shown.filter((it) => it.cast !== false && (it.alpha ?? 1) > 0.6);
    const far = (it: Item) => { const p = it.cable?.[1] ?? [it.m![12], it.m![13], it.m![14]]; return (it.behind ? 1e6 : 0) + Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]); };
    const clear = (it: Item) => it.ink || (it.alpha ?? 1) < 1;
    const whole = shown.filter((it) => !clear(it)).sort((a, b) => far(a) - far(b));
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    const now = this.casting(casts);
    if (now !== this.mapped) {
      this.mapped = now; const { p, u } = this.depth;
      gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, this.side, this.side); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.uniformMatrix4fv(u.uVP, false, L);
      for (const it of casts) this.one(u, it);
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.activeTexture(gl.TEXTURE0);
    const b = this.boxes.slice(0, 12), bx = new Float32Array(48), by = new Float32Array(24), r = this.room;
    b.forEach((q, k) => { bx.set([q.x, q.z, q.hw, q.hd], k * 4); by.set([q.y0, q.y1], k * 2); });
    const use = ({ p, u }: Program) => {
      gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uL, false, L); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uSun, S);
      gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uTaps, this.taps); gl.uniform2fv(u.uDisk, this.disk);
      gl.uniform1i(u.uNB, b.length); gl.uniform4fv(u.uBox, bx); gl.uniform2fv(u.uBoxY, by); gl.uniform4f(u.uCase, r.x, r.z, r.hw, r.hd); gl.uniform2f(u.uCaseY, r.y0, r.y1);
      return u;
    };
    const paint = (u: Uniforms, it: Item) => {
      gl.uniform3fv(u.uColor, hex(it.color || '#ffffff')); gl.uniform3fv(u.uColor2, hex(it.color2 || '#FFC933'));
      gl.uniform1f(u.uRough, it.rough ?? 0.5); gl.uniform1f(u.uMetal, it.metal ?? 0); gl.uniform1f(u.uEmit, it.emit ?? 0);
      gl.uniform1f(u.uGlass, it.glass ?? 0); gl.uniform1f(u.uAlpha, it.alpha ?? 1);
      gl.uniform2fv(u.uPulse, it.pulse || [0, 0]); gl.uniform1i(u.uInk, it.ink ? 1 : 0); gl.uniform1i(u.uCalm, it.calm ? 1 : 0);
      gl.uniform1i(u.uTexOn, it.tex ? (it.face === 'front' ? 2 : 1) : 0); gl.bindTexture(gl.TEXTURE_2D, it.tex?.t ?? this.blank);
      if (it.tex) gl.uniform4fv(u.uRect, it.rect!);
      gl.depthMask(!it.ink); this.one(u, it);
    };
    let u = use(this.solid); for (const it of whole) paint(u, it);
    // the page's shadow goes under what is already drawn, then the parts you can see through go over both
    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE);
    this.one(use(this.page), { mesh: this.plane, m: size(r.hw + 11, 1, r.hd + 11) });
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = use(this.solid); for (const it of items) if (shown.includes(it) && clear(it)) paint(u, it);
    gl.depthMask(true);
  }
  /** Milliseconds to finish everything asked for so far. It waits for the graphics chip, so it is used only before the first showing. */
  settle() { const t = performance.now(); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t; }
}
