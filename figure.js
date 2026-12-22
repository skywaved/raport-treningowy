// Szklana sylwetka, która wypełnia się płynem. Czyste WebGL2: kształt powstaje z funkcji
// odległości, a obwody z pomiarów zmieniają go na żywo.
const { max, min, abs, sqrt, exp, sin, cos, PI, hypot } = Math;
const mix = (a, b, t) => a + (b - a) * t, sat = x => min(1, max(0, x));
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };

/* ---------- kształt ---------- */
// wysokość, pół szerokości, pół głębokości, przesunięcie w przód
const TORSO = [[.82, .085, .07, -.005], [.88, .142, .098, -.008], [.95, .158, .108, -.012], [1.03, .148, .098, 0], [1.12, .138, .09, .004], [1.21, .15, .1, .004], [1.31, .172, .112, .004], [1.39, .18, .104, -.004], [1.44, .165, .084, -.012], [1.475, .11, .066, -.016], [1.51, .062, .054, -.014], [1.56, .048, .048, -.008]];
const curve = (pts, c) => y => {                       // gładka krzywa przez punkty
  let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++;
  const p = j => pts[max(0, min(pts.length - 1, j))], a = p(i), b = p(i + 1), h = b[0] - a[0], t = sat((y - a[0]) / h);
  const m = (l, r) => (r[c] - l[c]) / (r[0] - l[0] || 1), m0 = i ? m(p(i - 1), b) : m(a, b), m1 = i < pts.length - 2 ? m(a, p(i + 2)) : m(a, b);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * m1;
};
const table = (f, a, b, n = 256) => { const T = new Float32Array(n + 1); for (let i = 0; i <= n; i++) T[i] = f(mix(a, b, i / n)); return x => { const u = sat((x - a) / (b - a)) * n, i = min(n - 1, u | 0); return mix(T[i], T[i + 1], u - i); }; };
const tw = table(curve(TORSO, 1), .82, 1.56), td = table(curve(TORSO, 2), .82, 1.56), tz = table(curve(TORSO, 3), .82, 1.56);
const ell = (x, y, z, a, b, c) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / a / a, y / b / b, z / c / c); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
const bone = (A, B, prof) => {
  const r = table(curve(prof, 1), 0, 1, 64), dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => { const t = sat(((x - A[0]) * dx + (y - A[1]) * dy + (z - A[2]) * dz) / L); return hypot(x - A[0] - t * dx, y - A[1] - t * dy, z - A[2] - t * dz) - r(t); };
};
const SH = [.194, 1.402, -.014], EL = [.268, 1.13, -.03], WR = [.318, .885, .03], HIP = [.088, .9, -.004], KN = [.104, .5, .008], AN = [.112, .085, -.022];
const upArm = bone(SH, EL, [[0, .056], [.2, .058], [.5, .0515], [.8, .041], [1, .037]]);
const foreArm = bone(EL, WR, [[0, .037], [.25, .043], [.6, .034], [1, .0245]]);
const thigh = bone(HIP, KN, [[0, .084], [.22, .091], [.55, .08], [.85, .06], [1, .053]]);
const shin = bone(KN, AN, [[0, .052], [.12, .05], [.35, .057], [.65, .044], [1, .031]]);
const hand = bone(WR, [.338, .8, .056], [[0, .024], [.35, .031], [1, .026]]), fingers = bone([.338, .8, .056], [.337, .735, .074], [[0, .026], [1, .014]]);
const torso = (x, y, z) => {
  const w = tw(y), d = td(y), zz = z - tz(y), k0 = hypot(x / w, zz / d), k1 = hypot(x / w / w, zz / d / d);
  const e = k1 < 1e-6 ? -min(w, d) : k0 * (k0 - 1) / k1;
  let t = max(e, .84 - y, y - 1.56);
  t = smin(t, ell(x - .082, y - 1.36, z - .066, .096, .058, .042), .075);              // klatka
  t = smin(t, ell(x - .07, y - .915, z + .07, .08, .08, .06), .05);                   // pośladki
  return smin(t, ell(x - .085, y - 1.33, z + .085, .08, .1, .04), .05);               // plecy
};
const head = (x, y, z) => smin(smin(ell(x, y - 1.672, z + .004, .074, .098, .091), ell(x, y - 1.612, z - .02, .053, .056, .06), .045), hypot(x, max(0, abs(y - 1.52) - .05), z + .014) - .047, .03);
const arm = (x, y, z) => { let a = smin(upArm(x, y, z), foreArm(x, y, z), .02); a = smin(a, hand(x, y, z), .02); return smin(a, fingers(x, y, z), .015); };
const leg = (x, y, z) => {
  let a = smin(thigh(x, y, z), shin(x, y, z), .03);
  a = smin(a, ell(x - .1, y - .37, z + .034, .046, .1, .036), .04);                   // łydka
  a = smin(a, ell(x - .12, y - .036, z - .055, .04, .034, .115), .035);               // stopa
  return max(smin(a, hypot(x - .113, y - .04, z + .035) - .036, .03), -y);
};
const sdf = (x, y, z) => {
  x = abs(x);
  let d = torso(x, y, z);
  d = smin(d, head(x, y, z), .045);
  if (x > .06 && y < 1.55) d = smin(d, arm(x, y, z), mix(.008, .075, ss(1.2, 1.36, y)));
  if (y < 1.05) d = smin(d, leg(x, y, z), .035);
  return d;
};

function build() {                                     // surface nets na połowie siatki, druga połowa z lustra
  const H = .0125, nx = 32, X = nx * 2 + 1, Y = 147, Z = 34, y0 = -.012, z0 = -.205, F = new Float32Array(X * Y * Z).fill(9), S = 4;
  const at = (i, j, k) => (k * Y + j) * X + i, wx = i => (i - nx) * H;
  for (let k = 0; k < Z; k += S) for (let j = 0; j < Y; j += S) for (let i = nx; i < X; i += S) {
    const c = sdf(wx(i + S / 2), y0 + (j + S / 2) * H, z0 + (k + S / 2) * H), far = abs(c) > H * S * 1.35;
    for (let c2 = k; c2 < min(Z, k + S); c2++) for (let b = j; b < min(Y, j + S); b++) for (let a = i; a < min(X, i + S); a++) {
      const v = far ? c : sdf(wx(a), y0 + b * H, z0 + c2 * H); F[at(a, b, c2)] = v; F[at(2 * nx - a, b, c2)] = v;
    }
  }
  const id = new Int32Array(X * Y * Z).fill(-1), P = [], I = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const g = [0, 1, 2, 3, 4, 5, 6, 7].map(n => F[at(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2))]);
    let m = 0; for (let n = 0; n < 8; n++) if (g[n] < 0) m |= 1 << n;
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0;
    for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = g[a] / (g[a] - g[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); c++; }
    id[at(i, j, k)] = P.length / 3; P.push(wx(i + x / c), y0 + (j + y / c) * H, z0 + (k + z / c) * H);
  }
  const quad = (a, b, c, d, f) => { if (min(a, b, c, d) < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);
  }
  // pozycja 3, normalna 3, promień od osi 3, wagi obwodów 4+4, przynależność 3
  const n = P.length / 3, V = new Float32Array(n * 20), e = .002;
  const hat = (a, b, c, x) => x < b ? ss(a, b, x) : 1 - ss(b, c, x);
  for (let v = 0; v < n; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], gx, gy, gz;
    for (let r = 0; r < 2; r++) {
      gx = sdf(x + e, y, z) - sdf(x - e, y, z); gy = sdf(x, y + e, z) - sdf(x, y - e, z); gz = sdf(x, y, z + e) - sdf(x, y, z - e);
      const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!r) { const d = max(-H, min(H, sdf(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    const ax = abs(x), sg = x < 0 ? -1 : 1, q = [torso(ax, y, z), ax > .05 ? arm(ax, y, z) : 1, y < 1.05 ? leg(ax, y, z) : 1].map(d => exp(-max(0, d) / .012)), qs = q[0] + q[1] + q[2] || 1, [T, A, L] = q.map(o => o / qs);
    let rad, axis;
    if (T >= A && T >= L) { rad = [x, 0, z - tz(y)]; axis = y; }
    else if (A >= L) { const t = sat((SH[1] - y) / (SH[1] - EL[1])); rad = [x - sg * mix(SH[0], EL[0], t), 0, z - mix(SH[2], EL[2], t)]; axis = y; }
    else { const t = sat((HIP[1] - y) / (HIP[1] - KN[1])), u = sat((KN[1] - y) / (KN[1] - AN[1])); rad = [x - sg * (u ? mix(KN[0], AN[0], u) : mix(HIP[0], KN[0], t)), 0, z - (u ? mix(KN[2], AN[2], u) : mix(HIP[2], KN[2], t))]; axis = y; }
    V.set([x, y, z, gx, gy, gz, ...rad,
      T * hat(1.13, 1.33, 1.5, y), T * hat(1.04, 1.13, 1.32, y), T * hat(.85, 1.03, 1.12, y), A * hat(1.13, 1.27, 1.42, y),
      L * hat(.57, .78, .95, y), L * hat(.45, .57, .78, y), L * hat(.12, .36, .47, y), axis, T, A, L], v * 20);
  }
  return { V, I: new Uint16Array(I), n };
}

/* ---------- shadery ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 r; layout(location=3) in vec4 a; layout(location=4) in vec4 b; layout(location=5) in vec3 m;
uniform mat4 vp; uniform float yaw; uniform vec4 s0, s1, s2; uniform float breath;
out vec3 O, N, W, M, R;
void main(){
  bool right = p.x < 0.;                                   // prawa strona ciała jest po lewej stronie ekranu
  float k = a.x*(s0.x+breath) + a.y*s0.y + a.z*s0.z + a.w*(right ? s1.x : s1.y) + b.x*(right ? s1.z : s1.w) + b.y*(right ? s2.x : s2.y) + b.z*s2.z;
  vec3 q = p + r*k; O = q; R = r; M = m;
  float c = cos(yaw), s = sin(yaw); mat3 T = mat3(c,0.,-s, 0.,1.,0., s,0.,c);
  N = T*n; W = T*q; gl_Position = vp*vec4(W,1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 O, N, W, M, R; out vec4 o;
uniform vec3 eye, c1, c2, g1, g2; uniform float lvl, amp, t, solid, glow, dark, sweep; uniform vec4 tape; uniform float ghost;
float box(vec3 r, vec2 c, vec2 h, float s){ vec2 d = abs(r.xy-c)-h; return (1.-smoothstep(0.,s,max(d.x,d.y)))*step(0.,r.z+.35); }
void main(){
  vec3 n = normalize(N), v = normalize(eye-W); float nv = clamp(dot(n,v),0.,1.), f = pow(1.-nv,2.6);
  vec3 r = reflect(-v,n);
  float key = box(r,vec2(-.62,.42),vec2(.13,.42),.16), rim = box(r,vec2(.78,.2),vec2(.05,.55),.1), top = smoothstep(.75,1.,n.y);
  if (ghost > .5) { o = vec4(g2, pow(1.-nv,3.)*.55); o.rgb *= o.a; return; }
  float dif = .5+.5*dot(n,normalize(vec3(-.45,.75,.55)));
  // szkło
  vec3 gc = mix(g1,g2,f); float ga = mix(.2+.1*top, .92, f);
  // jednolita glina do widoku pomiarów
  vec3 clay = mix(c2*.42, mix(c1,vec3(1.),.3), smoothstep(.12,1.,dif))*(.7+.34*nv) + c1*f*.3;
  gc = mix(gc, clay, solid); ga = mix(ga, 1., solid);
  // płyn
  float wave = amp*(sin(O.x*11.+t*5.2)*.6+sin(O.z*17.-t*4.1+1.7)*.4)+.0025*sin(O.x*26.+t*2.3);
  float sy = lvl+wave, in_ = 1.-smoothstep(sy-.004,sy+.004,O.y), h = clamp(O.y/max(lvl,.25),0.,1.);
  vec3 lc = mix(c2,c1,h*h*.85+.1*dif); lc *= .62+.5*nv; lc += c1*f*.7;
  float ang = atan(R.x,R.z)*(M.y+M.z>.5?1.6:3.4); vec2 cell = vec2(ang*2.2,(O.y-t*.045)*17.), ci = floor(cell); float rn = fract(sin(dot(ci,vec2(12.98,78.23)))*43758.5);
  vec2 cf = fract(cell)-.5-vec2(rn-.5,fract(rn*7.)-.5)*.55; float bub = step(.72,rn)*smoothstep(.17*rn,.17*rn-.05,length(cf*vec2(.62,1.)))*smoothstep(0.,.12,sy-O.y);
  lc += bub*.22*nv; lc += exp(-abs(O.y-sy)*70.)*.55*step(.012,lvl);
  lc += glow*(c1*.55+.12)*(.4+f);
  vec3 col = mix(gc,lc,in_*(1.-solid)); float al = mix(ga,1.,in_);
  float sp = (key*mix(.42,.6,in_)+rim*.4)*(1.-.88*solid); col += sp; al = max(al,sp);
  col += exp(-pow((O.y-sweep)*9.,2.))*(.35+f)*mix(vec3(1.),c1,.4)*.9;
  // miarka owinięta wokół mierzonego miejsca
  if (tape.x > 0.) {
    float mem = tape.y < .5 ? M.x : tape.y < 1.5 ? M.y : M.z; bool side = tape.z < .5 || (tape.z < 1.5 ? O.x < 0. : O.x > 0.);
    float d = abs(O.y-tape.x), an = atan(R.x,R.z)/6.2832+.5, band = smoothstep(.0155,.0135,d)*step(.5,mem)*(side?1.:0.)*step(an,tape.w);
    float n1 = tape.y < .5 ? 60. : 26., tk = step(abs(fract(an*n1)-.5),.1)*step(O.y,tape.x-.002), big = step(abs(fract(an*n1/5.)-.5),.03)*step(O.y,tape.x+.005);
    vec3 tc = mix(vec3(1.,.93,.62)*(.62+.5*dif),vec3(.12,.1,.08),max(tk,big)); col = mix(col,tc,band); al = max(al,band);
  }
  col = clamp(col,0.,1.); col = mix(col, col*col*(3.-2.*col), .25*dark);
  o = vec4(col*al, al);
}`;
const PVS = `#version 300 es
layout(location=0) in vec4 p; uniform mat4 vp; uniform float px; void main(){ gl_Position = vp*vec4(p.xyz,1.); gl_PointSize = p.w*px/gl_Position.w; }`;
const PFS = `#version 300 es
precision highp float; uniform vec3 c1, c2; out vec4 o; void main(){ vec2 d = gl_PointCoord*2.-1.; float r = dot(d,d); if (r > 1.) discard; float z = sqrt(1.-r); vec3 c = mix(c2,c1,.35+.65*z)+pow(max(0.,dot(normalize(vec3(-.5,-.6,.6)),vec3(d,z))),18.)*.8; float a = smoothstep(1.,.82,r); o = vec4(c*a,a); }`;
const SVS = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 vp; out vec2 q; void main(){ q = p; gl_Position = vp*vec4(p.x*.62,0.,p.y*.4,1.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 q; uniform vec3 c1; uniform float dark, lvl, glow; out vec4 o; void main(){ float r = length(q); float s = exp(-r*r*9.)*mix(.32,.55,dark), g = exp(-r*r*4.2)*(.34+.4*glow)*smoothstep(0.,.35,lvl); g *= 1.-smoothstep(.7,1.,r); o = vec4(c1*g, max(s*(1.-smoothstep(.7,1.,r))*.9, g*.35)); }`;

/* ---------- kamera ---------- */
const VIEWS = {
  body: [.92, 5.1], chest: [1.3, 2.1, 1.335, 0], waist: [1.12, 2, 1.125, 0], belly: [1.03, 2, 1.03, 0],
  armR: [1.22, 2.1, 1.285, 1], armF: [1.22, 2.1, 1.285, 1], thighT: [.75, 2.3, .79, 2], thighB: [.6, 2.2, .575, 2], calf: [.38, 2.2, .37, 2],
};
const MORPH = ['chest', 'waist', 'belly', null, 'armRP', 'armRL', 'thighTP', 'thighTL', 'thighBP', 'thighBL', 'calf', null];

export class Figure {
  constructor(still = false) {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'figure'; this.canvas.setAttribute('aria-hidden', 'true');
    this.still = still;
    this.S = { lvl: [0, 0, 0], amp: 0, yaw: .32, vy: 0, ty: [.92, 0, .92], dist: [5.1, 0, 5.1], solid: [0, 0, 0], morph: new Float32Array(12), to: new Float32Array(12), tape: [0, 0, 0, 0], glow: 0, sweep: 3 };
    this.drops = []; this.hosts = []; this.t0 = performance.now(); this.last = 0;
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return;
    this.setup(); this.drag();
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.dead = false; this.setup(); this.wake(); });
    this.ro = new ResizeObserver(() => { this.size(); this.wake(); });
    this.io = new IntersectionObserver(e => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); });
    this.io.observe(this.canvas); this.ro.observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
  }
  setup() {
    const gl = this.gl, sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.main = prog(VS, FS); this.pts = prog(PVS, PFS); this.shadow = prog(SVS, SFS);
    const mesh = Figure.mesh ||= build(); this.count = mesh.I.length;
    const buf = (target, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use || gl.STATIC_DRAW); return b; };
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); buf(gl.ARRAY_BUFFER, mesh.V); buf(gl.ELEMENT_ARRAY_BUFFER, mesh.I);
    [[3, 0], [3, 3], [3, 6], [4, 9], [4, 13], [3, 17]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 80, o * 4); });
    this.pv = gl.createVertexArray(); gl.bindVertexArray(this.pv); this.pb = buf(gl.ARRAY_BUFFER, 64 * 16, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.sv = gl.createVertexArray(); gl.bindVertexArray(this.sv); buf(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }
  // Jedna sylwetka na całą aplikację: ostatni widok, który o nią poprosi, dostaje płótno.
  mount(el) { this.hosts = this.hosts.filter(h => h !== el); this.hosts.push(el); el.append(this.canvas); this.size(); this.wake(); }
  unmount(el) { this.hosts = this.hosts.filter(h => h !== el); const h = this.hosts[this.hosts.length - 1]; if (h && this.canvas.parentNode !== h) { h.append(this.canvas); this.size(); this.wake(); } else if (!h) this.canvas.remove(); }
  size() { const c = this.canvas, d = min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (w && h && (c.width !== (w * d | 0) || c.height !== (h * d | 0))) { c.width = w * d; c.height = h * d; } }
  drag() {
    const c = this.canvas; let x = null;
    c.addEventListener('pointerdown', e => { x = e.clientX; this.S.vy = 0; this.held = true; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (x === null) return; const d = (e.clientX - x) * .012; x = e.clientX; this.S.yaw += d; this.S.vy = d * 60; this.S.amp = min(.05, this.S.amp + abs(d) * .06); this.wake(); });
    const up = () => { x = null; this.held = false; this.touched = performance.now(); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  colors(c) { this.C = c; this.wake(); }                // {c1,c2,g1,g2,dark}
  // level 0..1, view: część ciała, morph: {chest: 1.02,...} względem pomiaru startowego
  set({ level, view = 'body', solid = 0, morph, ghost = false, side = 0 } = {}) {
    const S = this.S;
    if (level !== undefined) { const y = level <= 0 ? -.02 : .02 + min(1, level) * 1.76; if (abs(y - S.lvl[2]) > .004) S.amp = min(.05, S.amp + .012 + abs(y - S.lvl[2]) * .06); S.lvl[2] = y; }
    const v = VIEWS[view] || VIEWS.body; S.ty[2] = v[0]; S.dist[2] = v[1]; S.solid[2] = solid; this.ghost = ghost;
    if (v[2]) { if (S.tape[0] !== v[2] || S.tape[2] !== side) S.tape = [v[2], v[3], side, 0]; this.home = view === 'armR' || view === 'armF' ? (side === 2 ? -.5 : .5) : view === 'calf' ? 2.5 : .25; }
    else { S.tape = [0, 0, 0, 0]; this.home = .32; }
    if (morph) MORPH.forEach((k, i) => { S.to[i] = k && morph[k] ? (morph[k] - 1) * 1.35 : 0; });   // lekko podbite, żeby zmiana była widoczna
    this.touched = 0; this.wake();
  }
  splash(n = 8) {
    if (this.still) return;
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; this.drops.push({ x: s * (.5 + Math.random() * .25), y: .1 + Math.random() * .5, z: .35, vx: -s * (.75 + Math.random() * .3), vy: 2.1 + Math.random() * .8, r: .018 + Math.random() * .024, w: i * .045 }); }
    this.wake();
  }
  celebrate() {
    const S = this.S; S.glow = 1; S.sweep = -.3; this.sweeping = true; S.amp = .05; if (this.still) { S.glow = 0; S.sweep = 3; this.sweeping = false; return this.wake(); }
    S.vy = 13; this.touched = performance.now() + 900;
    for (let i = 0; i < 30; i++) { const a = i / 30 * 2 * PI; this.drops.push({ x: cos(a) * .16, y: 1.45 + Math.random() * .3, z: sin(a) * .16, vx: cos(a) * (.7 + Math.random() * .7), vy: 1.3 + Math.random() * 1.2, vz: sin(a) * .7, r: .012 + Math.random() * .026, w: Math.random() * .25, out: 1 }); }
    this.wake();
  }
  turn() { this.S.vy = 9; this.touched = performance.now(); this.wake(); }
  wake() { if (!this.raf && this.gl && !this.dead) { this.last = 0; this.raf = requestAnimationFrame(t => this.tick(t)); } }
  tick(now) {
    this.raf = 0; if (document.hidden || !this.canvas.isConnected || this.seen === false) return;
    const S = this.S, idle = !this.held && !this.drops.length && !this.sweeping && S.amp < .004 && S.glow < .02 && abs(S.vy) < .05 && !(S.tape[0] && S.tape[3] < 1) && [S.lvl, S.ty, S.dist, S.solid].every(s => abs(s[1]) < .004 && abs(s[2] - s[0]) < .002);
    if (this.last && now - this.last < (idle ? 30 : 7)) { this.raf = requestAnimationFrame(t => this.tick(t)); return; } // w spoczynku ok. 30 klatek: mniej baterii
    const dt = this.last ? min(.04, (now - this.last) / 1000) : .016; this.last = now;
    const sp = (s, k, c) => { if (this.still) { s[0] = s[2]; return; } s[1] += ((s[2] - s[0]) * k - s[1] * c) * dt; s[0] += s[1] * dt; };
    sp(S.lvl, 46, 7.5); sp(S.ty, 60, 15); sp(S.dist, 60, 15); sp(S.solid, 70, 17);
    for (let i = 0; i < 12; i++) S.morph[i] += (S.to[i] - S.morph[i]) * (this.still ? 1 : 1 - exp(-dt * 7));
    S.amp *= exp(-dt * 1.5); S.glow *= exp(-dt * 1.1); if (this.sweeping) { S.sweep += dt * 1.7; if (S.sweep > 2.4) { this.sweeping = false; S.sweep = 3; } }
    if (S.tape[0]) S.tape[3] = this.still ? 1 : min(1, S.tape[3] + dt * 1.25);
    const T = (now - this.t0) / 1000;
    if (!this.held) {
      S.yaw += S.vy * dt; S.vy *= exp(-dt * 2.2);
      if (now - (this.touched || 0) > 1600 && abs(S.vy) < .6) { let d = (this.home ?? .32) + (this.still ? 0 : sin(T * .55) * .16) - S.yaw; d = ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; S.yaw += d * (this.still ? 1 : 1 - exp(-dt * 2.4)); }
    }
    for (const d of this.drops) { if (d.w > 0) { d.w -= dt; continue; } d.vy -= 3.4 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += (d.vz || -.3) * dt; if (!d.out && abs(d.x) < .1) { d.dead = true; S.amp = min(.05, S.amp + .006); } if (d.y < -.1 || abs(d.x) > 1.4) d.dead = true; }
    this.drops = this.drops.filter(d => !d.dead);
    this.draw(T);
    if (!this.still || S.tape[3] < 1 && S.tape[0]) this.raf = requestAnimationFrame(t => this.tick(t));
  }
  draw(T) {
    const gl = this.gl, c = this.canvas, S = this.S, C = this.C; if (!C || !c.width) return;
    const asp = c.width / c.height, fov = .36, dist = S.dist[0] * max(1, .47 / asp), f = 1 / Math.tan(fov / 2), n = .1, r = 20;
    const eye = [0, S.ty[0] + dist * .05, dist], a = Math.atan2(dist * .05, dist), ca = cos(a), sa = sin(a);
    const V = [1, 0, 0, 0, 0, ca, sa, 0, 0, -sa, ca, 0, 0, -(ca * eye[1] - sa * eye[2]), -(sa * eye[1] + ca * eye[2]), 1];
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0], M = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) M[i * 4 + j] += P[k * 4 + j] * V[i * 4 + k];
    gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    let { p, u } = this.shadow; gl.useProgram(p); gl.uniformMatrix4fv(u.vp, false, M); gl.uniform3fv(u.c1, C.c1); gl.uniform1f(u.dark, C.dark); gl.uniform1f(u.lvl, max(S.lvl[0], S.solid[0])); gl.uniform1f(u.glow, S.glow); gl.bindVertexArray(this.sv); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    ({ p, u } = this.main); gl.useProgram(p); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.depthFunc(gl.LEQUAL);
    const m = S.morph; gl.uniformMatrix4fv(u.vp, false, M); gl.uniform1f(u.yaw, S.yaw); gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.c1, C.c1); gl.uniform3fv(u.c2, C.c2); gl.uniform3fv(u.g1, C.g1); gl.uniform3fv(u.g2, C.g2);
    gl.uniform1f(u.dark, C.dark); gl.uniform1f(u.lvl, S.lvl[0]); gl.uniform1f(u.amp, this.still ? 0 : S.amp); gl.uniform1f(u.t, this.still ? 0 : T); gl.uniform1f(u.solid, S.solid[0]); gl.uniform1f(u.glow, S.glow); gl.uniform1f(u.sweep, S.sweep); gl.uniform4fv(u.tape, S.tape);
    gl.uniform1f(u.breath, this.still ? 0 : sin(T * 1.7) * .006);
    const morph = v => { gl.uniform4f(u.s0, v[0], v[1], v[2], 0); gl.uniform4f(u.s1, v[4], v[5], v[6], v[7]); gl.uniform4f(u.s2, v[8], v[9], v[10], 0); }, tri = () => gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(this.vao);
    morph(m); gl.uniform1f(u.ghost, 0); gl.colorMask(false, false, false, false); tri(); gl.colorMask(true, true, true, true); tri();
    if (this.ghost) { gl.depthFunc(gl.ALWAYS); gl.depthMask(false); gl.uniform1f(u.ghost, 1); morph(new Float32Array(12)); tri(); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); }
    gl.disable(gl.CULL_FACE);
    const live = this.drops.filter(d => d.w <= 0).slice(0, 64);
    if (live.length) { ({ p, u } = this.pts); gl.useProgram(p); gl.uniformMatrix4fv(u.vp, false, M); gl.uniform1f(u.px, c.height * f); gl.uniform3fv(u.c1, C.c1); gl.uniform3fv(u.c2, C.c2); gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(live.flatMap(d => [d.x, d.y, d.z, d.r]))); gl.drawArrays(gl.POINTS, 0, live.length); }
    gl.bindVertexArray(null);
  }
}
