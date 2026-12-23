/* ============================================================
   STAGE - Three.js scene, scale mapping, materials, post-processing.
   Display distances are in AU; the GPU works in thousandths of an AU, relative to the camera.
   ============================================================ */
import * as THREE from 'three';
import { FullScreenQuad } from 'orrery/pass';
import { UnrealBloomPass } from 'orrery/bloom';

const { STARLIKE, LOCAL, KUIPER, kepler } = Physics, U = 1000, FAR = 1e9, FC = 1 / Math.log2(1 + FAR), LF = Math.log2(1 + FAR);
const V3 = THREE.Vector3, clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t;
const QUALITY = {
  low: { pr: 1, tex: 1024, msaa: 0, bh: 60, bloom: 0.4, stars: 4500, seg: 64 },
  high: { pr: 1.75, tex: 2048, msaa: 4, bh: 110, bloom: 0.5, stars: 9000, seg: 128 },
  ultra: { pr: 2.5, tex: 4096, msaa: 4, bh: 160, bloom: 0.6, stars: 14000, seg: 192 },
};
const RAMP = [[2000, 1, .2, .05], [3100, 1, .33, .11], [3800, 1, .43, .17], [5000, 1, .63, .32], [5800, 1, .74, .43], [7500, 1, .92, .8], [10000, .76, .86, 1], [25000, .48, .64, 1], [60000, .42, .6, 1]];
export function starColor(T) { let i = 0; while (i < RAMP.length - 2 && T > RAMP[i + 1][0]) i++; const a = RAMP[i], b = RAMP[i + 1], f = clamp((T - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(k => mix(a[k], b[k], f)); }
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', depth: false, stencil: false });
    this.r.autoClear = false; this.r.toneMapping = THREE.NoToneMapping; this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, 1e-4, 1e9); this.scene.matrixAutoUpdate = false;
    this.s = 0; this.time = 0; this.exposure = 1; this.views = new Map(); this.dying = []; this.fx = []; this.cache = new Map(); this.camPos = [0, 0, 0]; this.quality = 'high'; this.q = QUALITY.high; this.dprScale = 1;
    this.fc = { value: FC }; this.t = { value: 0 }; this.lb = []; this.X = null; this.D = new Float64Array(0); this.Rd = []; this.fade = 1; this.clock = 0;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.fsq = new FullScreenQuad();
    this.blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); this.blank.needsUpdate = true;
    this.geo = {}; this.buildEarthMask(); this.buildSky(); this.buildLines(); this.buildGlints(); this.buildOverlays();
    this.main = this.ctx = this.context(); this.root = this.main.root; this.ox = this.oy = 0;
  }
  mat(v, f, u = {}, o = {}) { return new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { uFC: this.fc, uTime: this.t, ...u }, ...o }); }
  add(m) { m.frustumCulled = false; (this.root || this.scene).add(m); return m; }
  async loadMaps() { this.maps = {}; await Promise.all(Object.entries(JSON.parse(document.getElementById('maps').textContent)).map(async ([k, u]) => { try { const i = new Image(); i.src = u; await i.decode(); const t = new THREE.Texture(i); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; this.maps[k] = t; } catch (e) { console.warn('Map not loaded: ' + k, e); } })); }
  /* Everything that belongs to one simulated system. The split view swaps between two of these. */
  context() { const root = new THREE.Group(); this.scene.add(root); return { root, views: new Map(), D: new Float64Array(0), Rd: [], lb: [], bh: [], starL: [], dying: [], fx: [], P: null, pts: null, pa: null, pu: null, pVer: -1, pd: null, simT: 0 }; }
  use(c) { if (this.ctx === c) return; const o = this.ctx; for (const k of CTX) { o[k] = this[k]; this[k] = c[k]; } o.root.visible = false; c.root.visible = true; this.ctx = c; }
  setSplit(on) { this.split = on; if (!on && this.twin) { this.use(this.twin); for (const id of [...this.views.keys()]) this.drop(id); if (this.pts) { this.pts.removeFromParent(); this.pts.geometry.dispose(); } this.use(this.main); this.twin.root.removeFromParent(); this.twin = null; } if (on && !this.twin) { this.twin = this.context(); this.twin.root.visible = false; } this.resize(true); }
  buildEarthMask() {
    const m = EarthMap.draw(2048), mk = d => { const t = new THREE.DataTexture(d, m.w, m.h, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.mask = [mk(m.a), mk(m.b)];
  }
  buildSky() {
    const gp = 29.8 * Math.PI / 180, ne = [Math.cos(gp) * Math.cos(Math.PI), Math.cos(gp) * Math.sin(Math.PI), Math.sin(gp)], cl = 266.84 * Math.PI / 180, cb = -5.54 * Math.PI / 180;
    const Y = [ne[0], ne[2], -ne[1]]; let X = [Math.cos(cb) * Math.cos(cl), Math.sin(cb), -Math.cos(cb) * Math.sin(cl)]; const Z = Data.norm(Data.cross(X, Y)); X = Data.cross(Y, Z);
    const gal = new THREE.Matrix3().set(X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]); this.gal = [X, Y, Z];
    const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: false }), sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GLSL.skyF, uniforms: { uGal: { value: gal } }, side: THREE.BackSide })));
    new THREE.CubeCamera(.1, 100, rt).update(this.r, sc); this.sky = rt.texture;
    this.bg = this.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ vertexShader: GLSL.bgV, fragmentShader: GLSL.bgF, uniforms: { uSky: { value: this.sky }, uK: { value: 1 } }, side: THREE.BackSide, depthTest: false, depthWrite: false }))); this.bg.renderOrder = -100;
    const n = 14000, r = new Physics.Rng(5), p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let d = r.dir(); if (r.next() < .55) { const l = r.next() < .5 ? r.gauss() * 1.1 : r.next() * 6.283, b = r.gauss() * .16; d = [0, 1, 2].map(k => Math.cos(b) * Math.cos(l) * X[k] + Math.sin(b) * Y[k] + Math.cos(b) * Math.sin(l) * Z[k]); }
      p.set(d, i * 3); const T = 2800 + Math.pow(r.next(), 2.2) * 22000, k = starColor(T).map(q => mix(q, 1, .45)), m = Math.pow(r.next(), 9), g = .12 + .5 * r.next() + m * 5; c.set(k.map(q => q * g), i * 3); s[i] = .55 + r.next() * .5 + m * 1.7;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    this.stars = this.add(new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: GLSL.starPV, fragmentShader: GLSL.starPF, uniforms: { uPx: { value: 1 } }, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true }))); this.stars.renderOrder = -99;
  }
  buildLines() {
    const N = this.lineCap = 20000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    this.lb0 = new Float32Array(N * 15); const ib = this.lineBuf = new THREE.InstancedInterleavedBuffer(this.lb0, 15, 1); ib.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('a0', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('a1', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute('c0', new THREE.InterleavedBufferAttribute(ib, 4, 6)); g.setAttribute('c1', new THREE.InterleavedBufferAttribute(ib, 4, 10)); g.setAttribute('aW', new THREE.InterleavedBufferAttribute(ib, 1, 14));
    this.lineRes = { value: new THREE.Vector2(1, 1) }; this.lines = this.add(new THREE.Mesh(g, this.mat(GLSL.lineV, GLSL.lineF, { uRes: this.lineRes }, { transparent: true, depthWrite: false, side: THREE.DoubleSide }))); this.lines.renderOrder = 20; this.nl = 0;
  }
  line(ax, ay, az, bx, by, bz, c, a0, a1, w = 1) {
    if (this.nl >= this.lineCap) return; const o = this.nl++ * 15, b = this.lb0, p = this.camPos;
    b[o] = (ax - p[0]) * U; b[o + 1] = (ay - p[1]) * U; b[o + 2] = (az - p[2]) * U; b[o + 3] = (bx - p[0]) * U; b[o + 4] = (by - p[1]) * U; b[o + 5] = (bz - p[2]) * U;
    b[o + 6] = b[o + 10] = c[0]; b[o + 7] = b[o + 11] = c[1]; b[o + 8] = b[o + 12] = c[2]; b[o + 9] = a0; b[o + 13] = a1; b[o + 14] = w;
  }
  buildGlints() {
    const g = new THREE.BufferGeometry(), N = 200; this.gl = { p: new Float32Array(N * 3), c: new Float32Array(N * 3), s: new Float32Array(N) };
    g.setAttribute('position', new THREE.BufferAttribute(this.gl.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.gl.c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(this.gl.s, 1));
    this.glints = this.add(new THREE.Points(g, this.mat(GLSL.glintV, GLSL.glintF, {}, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); this.glints.renderOrder = 12;
  }
  buildOverlays() {
    const pg = new THREE.PlaneGeometry(2, 2, 260, 260).rotateX(-Math.PI / 2);
    this.grid = this.add(new THREE.Mesh(pg, this.mat(GLSL.gridV, GLSL.gridF, { uOf: { value: new V3() }, uM: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, uNM: { value: 0 }, uExt: { value: 1 }, uGo: { value: new THREE.Vector2() }, uCell: { value: 1 }, uDep: { value: 1 } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide }))); this.grid.visible = false; this.grid.renderOrder = 5;
    this.hz = []; const rg = new THREE.RingGeometry(.4, 1, 160, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = this.add(new THREE.Mesh(rg, this.mat(GLSL.ringV, GLSL.hzF, { uI: { value: .5 }, uOu: { value: 1 } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); m.visible = false; m.renderOrder = 4; this.hz.push(m); }
    this.hill = [];
  }
  buildParticles(P) {
    this.P = P; if (this.pts) { this.pts.removeFromParent(); this.pts.geometry.dispose(); }
    const N = P.N, g = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pa = { p: at('position', 3), v: at('aV', 3), c: at('aC', 3), x: at('aX', 4) }; this.pVer = -1; this.pd = new Float64Array(6);
    const arr = (n, f) => Array.from({ length: n }, f); this.pu = { uCam: { value: new V3() }, uSP: { value: arr(4, () => new V3()) }, uSL: { value: arr(4, () => new V3()) }, uTau: { value: new THREE.Vector2() }, uPx: { value: 1 }, uClock: { value: 0 }, uU: { value: U }, uDim: { value: 1 }, uNL: { value: 0 }, uLp: { value: arr(14, () => new V3()) }, uLq: { value: arr(14, () => new V3()) }, uLr: { value: arr(14, () => new THREE.Vector4()) }, uS: { value: 0 } };
    this.pts = this.add(new THREE.Points(g, this.mat(GLSL.partV, GLSL.partF, this.pu, { transparent: true, depthWrite: false }))); this.pts.renderOrder = 8;
  }
  setQuality(k) { this.skyv?.flush(); this.quality = k; this.q = QUALITY[k]; this.dprScale = 1; if (this.twin) { this.use(this.twin); for (const id of [...this.views.keys()]) this.drop(id); this.use(this.main); } for (const t of this.cache.values()) t.dispose(); this.cache.clear(); for (const id of [...this.views.keys()]) this.drop(id); this.resize(true); }
  resize(force) {
    const cw = this.canvas.clientWidth || innerWidth, ch = this.canvas.clientHeight || innerHeight, tall = this.split && cw < ch * 1.1, w = this.split && !tall ? Math.floor(cw / 2) : cw, h = tall ? Math.floor(ch / 2) : ch, pr = Math.min(devicePixelRatio || 1, this.q.pr) * this.dprScale * (this.shot || 1);
    if (!force && w === this.w && h === this.h && pr === this.pr) return; this.cw = cw; this.ch = ch; this.ox = cw - w; this.oy = ch - h; this.w = w; this.h = h; this.pr = pr; this.r.setPixelRatio(pr); this.r.setSize(cw, ch, false);
    document.body.classList.toggle('tall', tall); document.body.style.setProperty('--cw', cw + 'px'); document.body.style.setProperty('--ch', ch + 'px'); const W = Math.floor(w * pr), H = Math.floor(h * pr); this.W = W; this.H = H; this.cam.aspect = w / h; for (const t of [this.rt0, this.rt1]) if (t) t.dispose();
    const dt = new THREE.DepthTexture(W, H, THREE.FloatType); this.rt0 = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: dt, depthBuffer: true }); this.rt1 = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
    if (this.bloom) this.bloom.dispose(); this.bloom = new UnrealBloomPass(new THREE.Vector2(W, H), this.q.bloom, .72, 1); this.bloom.setSize(W, H);
    if (!this.lensM) {
      const a = f => ({ value: [f(), f(), f()] });
      this.lensM = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: GLSL.lensF, depthTest: false, depthWrite: false, uniforms: { uT: { value: null }, uZ: { value: null }, uSky: { value: this.sky }, uN: { value: 0 }, uSteps: { value: 90 }, uP: a(() => new V3()), uAx: a(() => new V3(0, 1, 0)), uDisk: a(() => new V3()), uTan: { value: new THREE.Vector2() }, uCamM: { value: new THREE.Matrix3() }, uTime: this.t, uLF: { value: LF } } });
      this.outM = new THREE.ShaderMaterial({ vertexShader: this.lensM.vertexShader, fragmentShader: GLSL.outF, depthTest: false, depthWrite: false, uniforms: { uT: { value: null }, uExp: { value: 1 }, uTime: this.t, uVig: { value: .55 }, uFade: { value: 1 }, uAsp: { value: 1 }, uGW: { value: new THREE.Vector4(.5, .5, 0, -1) } } });
    }
    this.lineRes.value.set(W / 2 / Math.max(1, pr * .8), H / 2 / Math.max(1, pr * .8));
  }
  sphere(n) { return this.geo['s' + n] ||= new THREE.SphereGeometry(1, n, n / 2); }
  bake(type, seed, size, map) {
    const key = type + seed + size + (map || ''); if (this.cache.has(key)) { const t = this.cache.get(key); this.cache.delete(key); this.cache.set(key, t); return t; }
    const rt = new THREE.WebGLRenderTarget(size, size / 2, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: 8 });
    for (const t of rt.textures) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL.bakeV, fragmentShader: type === 'cloud' ? GLSL.cloudF : GLSL.bakeF(type, map), uniforms: { uMap: { value: map ? this.maps[map] : this.blank }, uMap2: { value: map === 'earth' ? this.maps.night : map === 'moon' ? this.maps.moonh : this.blank }, uSeed: { value: seed }, uMask: { value: this.mask[0] }, uMask2: { value: this.mask[1] } }, depthTest: false, depthWrite: false });
    this.fsq.material = m; this.r.setRenderTarget(rt); this.fsq.render(this.r); this.r.setRenderTarget(null); m.dispose(); if (map) for (const k of [map, map === 'earth' ? 'night' : 'moonh']) this.maps[k]?.dispose(); this.cache.set(key, rt);
    if (this.cache.size > 46) { const used = new Set([this.views, this.main.views, this.twin?.views, this.skyv?.ctx.views].flatMap(m => m ? [...m.values()] : []).flatMap(v => v.tex || [])); for (const [k, t] of this.cache) if (!used.has(t) && t !== rt) { t.dispose(); this.cache.delete(k); if (this.cache.size <= 40) break; } }
    return rt;
  }
  lights() { const a = () => Array.from({ length: 4 }, () => new V3()); return { uLD: { value: a() }, uLI: { value: a() } }; }
  rockGeo(seed) {
    const g = new THREE.SphereGeometry(1, 96, 64), p = g.attributes.position, r = new Physics.Rng(seed * 991 + 7), k = Array.from({ length: 14 }, (_, i) => [r.dir(), 1.2 + i * .55, r.next() * 6.28, .16 / (1 + i * .5)]), sq = [.72 + r.next() * .3, .7 + r.next() * .25, 1.12];
    for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; let h = 1; for (const [d, f, o, a] of k) h += a * Math.sin(f * 2 * (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) + o); p.setXYZ(i, v[0] * h * sq[0], v[1] * h * sq[1], v[2] * h * sq[2]); }
    g.computeVertexNormals(); return g;
  }
  make(m) {
    const k = m.kind, v = { id: m.id, kind: k, surf: m.surf, ring0: m.ring, atm0: !!m.atm, parts: [], spin: 0, imp: Array.from({ length: 4 }, () => ({ v: new THREE.Vector4(), t0: -1 })), rot: new THREE.Matrix3(), kl: m.kind };
    const impU = { uImp: { value: v.imp.map(i => i.v) }, uImpT: { value: [-1, -1, -1, -1] } }, col = lin(m.color || '#ffffff');
    if (k === 'bh') { v.disk = m.quiet ? .12 : 1; return v; }
    if (STARLIKE[k]) {
      const c = new V3(...starColor(m.T || 5772)), small = k !== 'star';
      v.mesh = this.add(new THREE.Mesh(this.sphere(this.q.seg), this.mat(GLSL.planetV, GLSL.starF, { uCol: { value: c }, uDis: { value: 0 }, uGran: { value: small ? 5 : m.T > 9000 ? 9 : 15 }, uSpot: { value: small || m.T > 9000 ? 0 : 1 }, uPow: { value: small ? 5 : 2.5 }, uRot: { value: v.rot }, ...impU })));
      v.cor = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat(GLSL.billV, GLSL.coronaF, { uCol: { value: c }, uSize: { value: 1 }, uIn: { value: .16 }, uPow: { value: small ? 1.3 : 1.15 }, uProm: { value: small ? 0 : 1 } }, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); v.cor.renderOrder = 9; v.parts.push(v.mesh, v.cor); v.uCol = c;
      if (k === 'pulsar') { v.beams = [1, -1].map(() => { const b = this.ribbon(0, [.55, .8, 1.25]); v.parts.push(b); return b; }); }
      return v;
    }
    const s = m.surf || 'icy', big = k === 'planet' && s !== 'asteroid', defs = {}; if (['jupiter', 'saturn', 'uranus', 'neptune', 'gas', 'hotgas', 'venus', 'titan', 'rogue'].includes(s)) defs.GAS = 1; if (s === 'earth') defs.CITY = 1; if (s === 'earth' || s === 'ocean') { defs.CLOUDS = 1; defs.EARTHY = 1; } if (s === 'lava' || s === 'io') defs.EMIS = 1; if (s === 'hotgas') defs.HOTGAS = 1;
    const mp = m.map && this.maps?.[m.map] ? m.map : null, T = this.bake(s, +(m.seed || 1).toFixed(3), mp === 'earth' && this.q.tex >= 2048 ? 4096 : big || mp === 'moon' ? this.q.tex : this.q.tex / 2, mp), cl = defs.CLOUDS ? this.bake('cloud', +(m.seed || 1).toFixed(3), this.q.tex) : null; v.tex = [T, cl].filter(Boolean);
    const L = this.lights(); v.L = L; v.pole = new V3(0, 1, 0); const rock = k === 'asteroid' || k === 'comet' || k === 'fragment'; v.rock = rock;
    const atm = m.atm || [[0, 0, 0], 0]; v.u = { uA: { value: T.textures[0] }, uB: { value: T.textures[1] }, uCl: { value: cl ? cl.textures[0] : this.blank }, uRot: { value: v.rot }, ...L, uAtm: { value: new V3(...atm[0]) }, uAtmK: { value: atm[1] }, uPole: { value: v.pole }, uDis: { value: 0 }, uIce: { value: 0 }, uHeat: { value: 0 }, uDet: { value: 0 }, uCloud: { value: 1 }, uFlat: { value: 0 }, uHot: { value: s === 'io' ? .7 : 1 }, uAmb: { value: .012 }, uVol: { value: 0 }, uCity: { value: 1 }, uDust: { value: 0 }, uDry: { value: 0 }, uRing: { value: m.ring === 'saturn' ? 1 : 0 }, ...impU };
    v.mesh = this.add(new THREE.Mesh(rock ? this.rockGeo(m.seed || 1) : this.sphere(big ? this.q.seg : Math.min(this.q.seg, 96)), this.mat(GLSL.planetV, GLSL.planetF(s), v.u, { defines: defs }))); v.parts.push(v.mesh);
    if (m.atm) { v.au = { uC: { value: new V3() }, ...L, uAtm: v.u.uAtm, uAtmK: v.u.uAtmK, uPole: { value: v.pole }, uR: { value: 1 }, uH: { value: defs.GAS && s !== 'venus' && s !== 'titan' ? .025 : .05 }, uAur: { value: m.aurora || 0 }, uFade: { value: 1 } }; v.atm = this.add(new THREE.Mesh(this.sphere(64), this.mat(GLSL.plainV, GLSL.atmF, v.au, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))); v.atm.renderOrder = 6; v.parts.push(v.atm); }
    if (m.ring) { v.ru = { uC: { value: new V3() }, ...L, uPole: { value: v.pole }, uR: { value: 1 }, uFade: { value: 1 }, uAmb: { value: .012 }, uRing: { value: m.ring === 'uranus' ? 2 : 1 } }; v.ring = this.add(new THREE.Mesh(this.geo.ring ||= new THREE.RingGeometry(1.2, 2.3, 256, 1).rotateX(-Math.PI / 2), this.mat(GLSL.ringV, GLSL.ringF, v.ru, { side: THREE.DoubleSide, transparent: true, depthWrite: false }))); v.ring.renderOrder = 7; v.parts.push(v.ring); }
    if (k === 'comet') { v.tails = [this.ribbon(1, [.35, .72, 1.3]), this.ribbon(2, [1, .82, .58])]; v.cor = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat(GLSL.billV, GLSL.flashF, { uCol: { value: new V3(.55, .9, .85) }, uSize: { value: 1 }, uA: { value: 0 }, uRingR: { value: 0 } }, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); v.parts.push(...v.tails, v.cor); }
    return v;
  }
  ribbon(mode, c) {
    const g = this.geo.rib ||= (() => { const n = 40, p = [], ix = []; for (let i = 0; i <= n; i++) p.push(i / n, -1, 0, i / n, 1, 0); for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); return q; })();
    const m = this.add(new THREE.Mesh(g, this.mat(GLSL.ribV, GLSL.ribF, { uO: { value: new V3() }, uD: { value: new V3(0, 1, 0) }, uK: { value: new V3() }, uL: { value: 1 }, uW0: { value: .1 }, uW1: { value: 1 }, uCol: { value: new V3(...c) }, uA: { value: 1 }, uMode: { value: mode } }, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }))); m.renderOrder = 10; return m;
  }
  drop(id) { const v = this.views.get(id); if (!v) return; this.kill(v); this.views.delete(id); }
  kill(v) { for (const p of v.parts) { p.removeFromParent(); p.material.dispose(); if (v.rock && p === v.mesh) p.geometry.dispose(); } }
  dissolve(id) { const v = this.views.get(id); if (!v) return; this.views.delete(id); v.dieAt = this.clock; if (!v.parts.length) return; v.at = v.disp.slice(); v.rad = v.R; this.dying.push(v); }

  dispR(kind, R, M) {
    let c = R < .005 ? 2 * Math.pow(R, .45) : .178 + (R - .00465) * 1.02;
    if (kind === 'bh') c = clamp(.016 * Math.pow(M, .25), .008, .3); else if (kind === 'ns' || kind === 'pulsar' || kind === 'magnetar') c = .02; else if (kind === 'wd') c = .03; else if (kind === 'asteroid') c = Math.max(.0045, c * .8); else if (kind === 'comet') c = .0035; else if (kind === 'fragment') c *= .7;
    return Math.exp(mix(Math.log(Math.max(c, R)), Math.log(R), this.s));
  }
  dc(l, d) { const x = clamp(d / l.R, 1, l.xh), c = l.Rd * (1 + Math.pow(x - 1, .36)); return Math.max(Math.exp(mix(Math.log(c), Math.log(Math.max(d, 1e-12)), this.s)), d); }
  layout(w, X) {
    const n = w.n, M = w.M, hills = w.hills(), ord = [...Array(n).keys()].sort((a, b) => M[b] - M[a]); if (this.D.length < n * 3) this.D = new Float64Array(n * 3 + 60); const D = this.D; this.Rd.length = n; this.lb = [];
    for (const i of ord) {
      const m = w.meta[i], R = w.R[i], star = !!STARLIKE[m.kind], Rd = this.Rd[i] = this.dispR(m.kind, R, M[i]); let x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2], best = 1, bl = null, bd = 0;
      for (const l of this.lb) if (!l.star) { const d = Math.hypot(x - l.x[0], y - l.x[1], z - l.x[2]), q = d / l.reach; if (q < best) { best = q; bl = l; bd = d; } }
      if (!bl) for (const l of this.lb) if (l.star) { const d = Math.hypot(x - l.x[0], y - l.x[1], z - l.x[2]); if (d < l.Rd * 5) { bl = l; bd = d; } }
      if (bl && bd > 0) { let nd; if (bl.star) nd = Math.sqrt(Math.sqrt(bd ** 4 + (1.2 * bl.Rd) ** 4)); else nd = this.dc(bl, bd); const f = nd / bd; x = bl.d[0] + (x - bl.x[0]) * f; y = bl.d[1] + (y - bl.x[1]) * f; z = bl.d[2] + (z - bl.x[2]) * f; }
      D[i * 3] = x; D[i * 3 + 1] = y; D[i * 3 + 2] = z;
      if (this.lb.length < 14 && (star || M[i] > 1e-9)) { const xh = clamp((isFinite(hills[i]) ? hills[i] : 1) / R, 2, 1000), l = { i, id: m.id, star, R, Rd, xh, x: [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]], d: [x, y, z] }; l.reach = star ? 0 : Rd * (1 + Math.pow(xh - 1, .36)); this.lb.push(l); }
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (w.meta[i].kind === 'bh' && w.meta[j].kind === 'bh') { const d = Math.hypot(D[i * 3] - D[j * 3], D[i * 3 + 1] - D[j * 3 + 1], D[i * 3 + 2] - D[j * 3 + 2]) * .036; for (const q of [i, j]) this.Rd[q] = Math.min(this.Rd[q], Math.max(w.R[q], d)); }
  }
  /* Inverse of the display mapping, used when the user drags or places something. */
  toPhysical(P, skip) {
    let best = null, q = 1; for (const l of this.lb) { if (l.id === skip) continue; const d = Math.hypot(P[0] - l.d[0], P[1] - l.d[1], P[2] - l.d[2]), r = l.star ? l.Rd * 1.6 : l.reach * mix(1, .02, this.s); if (d / r < q) { q = d / r; best = [l, d]; } }
    if (!best) return P.slice(); const [l, D] = best; let d;
    if (l.star) d = Math.max(D ** 4 - (1.2 * l.Rd) ** 4, 0) ** .25 || l.R * 2.2; else { let a = l.R * 1.05, b = l.R * l.xh; if (this.dc(l, a) >= D) d = l.R * 1.3; else { for (let k = 0; k < 50; k++) { const m = Math.sqrt(a * b); if (this.dc(l, m) < D) a = m; else b = m; } d = b; } }
    d = Math.max(d, l.R * 1.3); const f = d / (D || 1); return [0, 1, 2].map(k => l.x[k] + (P[k] - l.d[k]) * f);
  }
  /* Offset from a host body, mapped to display space */
  mapOffset(id, o) { const l = this.lb.find(q => q.id === id); if (!l) return null; const d = Math.hypot(o[0], o[1], o[2]), f = l.star ? 1 : this.dc(l, d) / d; return [l.d[0] + o[0] * f, l.d[1] + o[1] * f, l.d[2] + o[2] * f]; }
  project(p) { const v = this._v ||= new V3(); v.set((p[0] - this.camPos[0]) * U, (p[1] - this.camPos[1]) * U, (p[2] - this.camPos[2]) * U).applyMatrix4(this.cam.matrixWorldInverse); const w = -v.z; if (w <= 0) return null; const k = this.h / 2 / Math.tan(this.cam.fov * Math.PI / 360); return { x: this.ox + this.w / 2 + v.x / w * k, y: this.oy + this.h / 2 - v.y / w * k, w: w / U, px: k / w * U }; }
  /* In the split view, a point on the original maps to the same point on the user's side. */
  local(x, y) { return this.split ? [x < this.ox ? x : x - this.ox, y < this.oy ? y : y - this.oy] : [x, y]; }
  ray(x, y) { [x, y] = this.local(x, y); const t = Math.tan(this.cam.fov * Math.PI / 360), v = new V3((x / this.w * 2 - 1) * t * this.cam.aspect, (1 - y / this.h * 2) * t, -1).normalize().applyQuaternion(this.cam.quaternion); return [v.x, v.y, v.z]; }
  setCamera(pos, look, up) { this.camPos = pos; this.cam.position.set(0, 0, 0); this.cam.up.set(...up); this.cam.lookAt(look[0], look[1], look[2]); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true); this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert(); }

  impact(id, dir, size) { const v = this.views.get(id); if (!v || !v.imp) return; const o = new V3(...dir).applyMatrix3(v.rot.clone().transpose()); let s = v.imp[0]; for (const i of v.imp) if (i.t0 < s.t0) s = i; s.v.set(o.x, o.y, o.z, size); s.t0 = this.clock; }
  clearFx() { for (const f of this.fx) { f.m.removeFromParent(); f.m.material.dispose(); f.m.geometry.dispose(); } this.fx = []; this.gw = null; }
  shell(pos, size, c1, c2, life = 16) { const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat(GLSL.billV, GLSL.shellF, { uCol: { value: new V3(...c1) }, uCol2: { value: new V3(...c2) }, uSize: { value: 1 }, uA: { value: 1 }, uRingR: { value: 0 } }, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); m.renderOrder = 11; this.fx.push({ m, pos, size, t0: this.clock, life }); }
  flash(pos, size, col, life = 2.6, follow = null) { const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat(GLSL.billV, GLSL.flashF, { uCol: { value: new V3(...col) }, uSize: { value: 1 }, uA: { value: 1 }, uRingR: { value: 0 } }, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); m.renderOrder = 11; this.fx.push({ m, pos, size, t0: this.clock, life, follow }); }

  update(w, X, V, simDt, realDt, opt) {
    this.clock += realDt; this.time += realDt; this.t.value = this.time; this.nl = 0; const D = this.D, ids = new Set(); const stars = []; const cp = this.camPos;
    for (let i = 0; i < w.n; i++) { const L = Data.lum(w.meta[i], w.R[i]); if (L > 0) stars.push({ i, L, c: starColor(w.meta[i].T || 5772).map(q => mix(q, 1, .55)) }); }
    stars.sort((a, b) => b.L - a.L); this.starL = stars; let gi = 0; const G0 = this.gl; const bhs = [];
    for (let i = 0; i < w.n; i++) {
      const m = w.meta[i]; ids.add(m.id); let v = this.views.get(m.id);
      if (v && (v.kind !== m.kind || v.surf !== m.surf)) { this.drop(m.id); v = null; } if (!v) { v = this.make(m); this.views.set(m.id, v); }
      const R = this.Rd[i], x = D[i * 3], y = D[i * 3 + 1], z = D[i * 3 + 2], px = (x - cp[0]) * U, py = (y - cp[1]) * U, pz = (z - cp[2]) * U, dist = Math.hypot(px, py, pz) / U, pix = R / dist * this.h / 2 / Math.tan(this.cam.fov * Math.PI / 360); v.disp = [x, y, z]; v.R = R; v.pix = pix; v.dist = dist;
      const rate = 2 * Math.PI * simDt * 365.25 / (Math.abs(m.spin) || 1), cap = realDt * (STARLIKE[m.kind] ? .25 : .5); v.spin += clamp(rate, -cap, cap) * Math.sign(m.spin || 1);
      const b = Data.basisFor(m.pole || [0, 1, 0]); if (opt.host && Math.abs(rate) <= cap) { const h = opt.host(i), q = h >= 0 ? [0, 1, 2].map(k => X[h * 3 + k] - X[i * 3 + k]) : opt.face?.(i); if (q) { v.spin = Math.atan2(-(q[0] * b[2][0] + q[1] * b[2][1] + q[2] * b[2][2]), q[0] * b[0][0] + q[1] * b[0][1] + q[2] * b[0][2]); } } const c = Math.cos(v.spin), s = Math.sin(v.spin), bx = b[0], by = b[1], bz = b[2], e0 = [0, 1, 2].map(k => bx[k] * c - bz[k] * s), e2 = [0, 1, 2].map(k => bx[k] * s + bz[k] * c); v.rot.set(e0[0], by[0], e2[0], e0[1], by[1], e2[1], e0[2], by[2], e2[2]); v.ax = by;
      if (m.kind === 'bh') { bhs.push({ v, m, R, p: [px, py, pz], dist }); if (v.glow > 0) v.glow *= Math.exp(-realDt * .25); }
      let lit = 0, tint = [1, 1, 1];
      if (v.L) { let k = 0; for (const q of stars) { if (k > 3) break; const j = q.i; const dx = X[j * 3] - X[i * 3], dy = X[j * 3 + 1] - X[i * 3 + 1], dz = X[j * 3 + 2] - X[i * 3 + 2], d2 = dx * dx + dy * dy + dz * dz, F = q.L / d2, E = Math.min(Math.pow(F, .15) * 1.12, 3) * clamp((Math.log10(F) + 7) / 3, 0, 1); const ex = D[j * 3] - x, ey = D[j * 3 + 1] - y, ez = D[j * 3 + 2] - z, l = Math.hypot(ex, ey, ez) || 1; v.L.uLD.value[k].set(ex / l, ey / l, ez / l); v.L.uLI.value[k].set(q.c[0] * E, q.c[1] * E, q.c[2] * E); if (E > lit) { lit = E; tint = q.c; } k++; } for (; k < 4; k++) v.L.uLI.value[k].set(0, 0, 0); v.pole.set(...by); }
      if (v.mesh) {
        const o = v.mesh; o.visible = pix > .35; o.matrixAutoUpdate = false; const S = R * U; o.matrix.set(e0[0] * S, by[0] * S, e2[0] * S, px, e0[1] * S, by[1] * S, e2[1] * S, py, e0[2] * S, by[2] * S, e2[2] * S, pz, 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true;
        const it = o.material.uniforms.uImpT.value; v.imp.forEach((q, k) => { const a = q.t0 < 0 ? -1 : this.clock - q.t0; it[k] = a > 60 ? -1 : a; });
        if (STARLIKE[m.kind]) { const cc = starColor(m.T || 5772); v.uCol.set(...cc); const f = m.kind === 'star' ? 5.2 : 9; v.cor.position.set(px, py, pz); v.cor.material.uniforms.uSize.value = R * f * U; v.cor.material.uniforms.uIn.value = 1 / f; v.cor.visible = pix > .4; { const near = clamp((pix - 25) / 150, 0, 1), k = m.kind === 'star'; o.material.uniforms.uPow.value = (k ? mix(2.3, 1.3, near) : mix(5, 2.2, near)); v.cor.material.uniforms.uPow.value = (k ? mix(.85, .5, near) : mix(1.2, .8, near)); } o.material.uniforms.uSpot.value = m.kind === 'star' && m.T < 9000 ? 1 : 0; }
        else {
          const u = v.u, Tq = opt.temp ? opt.temp(i) : null; u.uDet.value = clamp((pix - this.h * .28) / (this.h * .5), 0, 1); u.uAmb.value = opt.ambient;
          if (m.key === 'earth' || m.surf === 'ocean') { const T = m.key === 'earth' ? w.extra.earthT ?? 288 : Tq ? Tq.surf : 288; u.uIce.value += (clamp((280 - T) / 42, 0, 1) - u.uIce.value) * Math.min(1, realDt * 3); u.uHeat.value += (clamp((T - 315) / 900, 0, 1) - u.uHeat.value) * Math.min(1, realDt * 3); const ez = Math.min(1, realDt * 1.6), go = (q, to) => { q.value += (to - q.value) * ez; }; go(u.uDry, clamp((T - 325) / 75, 0, 1)); go(u.uCloud, clamp(1 - Math.max(0, 260 - T) / 60, .05, 1) * clamp(1 - (T - 470) / 260, 0, 1) * (1 + clamp((T - 318) / 60, 0, .9))); if (m.key === 'earth' && opt.earth) { const e = opt.earth; go(u.uCity, e.city); go(u.uDust, e.dust); if (v.au) go(v.au.uAur, (m.aurora || 0) * (1 + Math.min(e.rad, 6) * 1.2)); } }
          else if (Tq) u.uHeat.value = clamp((Tq.eq - 750) / 900, 0, 1);
          { const H = opt.heat ? opt.heat(i) : 0; if (m.surf === 'io') u.uHot.value = clamp(.35 + .19 * H, .1, 2.2); u.uVol.value += (clamp(Math.log10(Math.max(H, .01) / 3) / 1.8, 0, 1) - u.uVol.value) * Math.min(1, realDt * 2); }
          if (m.kind === 'fragment') u.uHot.value = Math.max(.12, Math.exp(-(this.clock - (v.b0 ??= this.clock)) / 25) * 1.6);
        }
      }
      if (v.atm) { const S = R * U; v.atm.position.set(px, py, pz); v.atm.scale.setScalar(S * (1 + v.au.uH.value) * 1.004); v.au.uC.value.set(px, py, pz); v.au.uR.value = S; v.atm.visible = pix > 2; }
      if (v.ring) { v.ring.matrixAutoUpdate = false; const S = R * U; v.ring.matrix.set(bx[0] * S, by[0] * S, bz[0] * S, px, bx[1] * S, by[1] * S, bz[1] * S, py, bx[2] * S, by[2] * S, bz[2] * S, pz, 0, 0, 0, 1); v.ring.matrixWorldNeedsUpdate = true; v.ru.uC.value.set(px, py, pz); v.ru.uR.value = S; v.ring.visible = pix > .6; }
      if (v.beams) { const a = this.time * 4.2, t = .55, ax = by.map((q, k) => q * Math.cos(t) + (bx[k] * Math.cos(a) + bz[k] * Math.sin(a)) * Math.sin(t)); v.beam = ax; const Ln = Math.max(R * 42, .001); v.beams.forEach((bm, k) => { const u = bm.material.uniforms, sg = k ? -1 : 1; u.uO.value.set(px, py, pz); u.uD.value.set(ax[0] * sg, ax[1] * sg, ax[2] * sg); u.uL.value = Ln * U; u.uW0.value = R * .22 * U; u.uW1.value = R * 5 * U; u.uA.value = 1.7; }); }
      if ((m.kind === 'pulsar' || m.kind === 'magnetar') && pix > 2) this.fieldLines([x, y, z], v.beam || by, R, m.kind === 'magnetar' ? [.62, .5, 1] : [.4, .66, 1], clamp((pix - 2) / 10, 0, 1) * .5);
      if (v.tails) this.comet(v, i, X, V, R, [px, py, pz], stars);
      if (pix < 5 && gi < 199 && m.kind !== 'bh') { const f = clamp((5 - pix) / 3, 0, 1), st = STARLIKE[m.kind], q = st ? starColor(m.T || 5772) : lin(m.color || '#fff'), br = st ? 2.4 : (.2 + lit * .8) * (m.kind === 'moon' ? .55 : m.kind === 'planet' ? 1 : .6); G0.p.set([px, py, pz], gi * 3); G0.c.set(q.map((z1, k) => z1 * br * f * (st ? 1 : tint[k])), gi * 3); G0.s[gi++] = (st ? 22 : m.kind === 'planet' ? 13 : 7) * Math.max(1, this.pr * .9); }
    }
    for (const id of [...this.views.keys()]) if (!ids.has(id)) this.drop(id);
    const gg = this.glints.geometry; gg.setDrawRange(0, gi); for (const k of ['position', 'aC', 'aS']) gg.attributes[k].needsUpdate = true;
    this.dying = this.dying.filter(v => { const a = (this.clock - v.dieAt) / 1.3; if (a >= 1) { this.kill(v); return false; } const p = v.at.map((q, k) => (q - cp[k]) * U); for (const o of v.parts) { if (o === v.mesh) { o.matrix.setPosition(...p); o.matrixWorldNeedsUpdate = true; o.material.uniforms.uDis.value = Math.max(a, .001); } else if (o === v.ring) { o.matrix.setPosition(...p); o.matrixWorldNeedsUpdate = true; v.ru.uFade.value = 1 - a; v.ru.uC.value.set(...p); } else { o.position.set(...p); const u = o.material.uniforms; if (u.uFade) { u.uFade.value = 1 - a; u.uC.value.set(...p); } if (u.uPow) u.uPow.value *= .9; if (u.uA) u.uA.value *= .85; } } return true; });
    this.fx = this.fx.filter(f => { const a = (this.clock - f.t0) / f.life; if (a >= 1) { f.m.removeFromParent(); f.m.material.dispose(); f.m.geometry.dispose(); return false; } const fv = f.follow && this.views.get(f.follow), p = fv ? fv.disp.map((q, k) => q + f.pos[k]) : f.pos, u = f.m.material.uniforms; f.m.position.set((p[0] - cp[0]) * U, (p[1] - cp[1]) * U, (p[2] - cp[2]) * U); u.uSize.value = f.size * U; u.uA.value = Math.pow(1 - a, 1.7) * 1.9; u.uRingR.value = 1 - Math.pow(1 - a, 2.4); return true; });
    bhs.sort((a, b) => a.dist - b.dist); this.bh = bhs.slice(0, 3); this.updateParticles(w, X, stars);
  }
  fieldLines(p, ax, R, c, a) { const b = Data.basisFor(ax); for (let k = 0; k < 8; k++) { const f = k * Math.PI / 4, e = [0, 1, 2].map(q => b[0][q] * Math.cos(f) + b[2][q] * Math.sin(f)); for (const L of [3.2, 6.5]) { let q = null; for (let i = 0; i <= 26; i++) { const t = .32 + i / 26 * (Math.PI - .64), r = R * L * Math.sin(t) ** 2, n = [0, 1, 2].map(z => p[z] + ax[z] * r * Math.cos(t) + e[z] * r * Math.sin(t)); if (q) this.line(...q, ...n, c, a, a); q = n; } } } }
  comet(v, i, X, V, R, p, stars) {
    const s = stars[0]; let A = 0, d = [0, 1, 0], r = 9; if (s) { d = [0, 1, 2].map(k => X[i * 3 + k] - X[s.i * 3 + k]); r = Math.hypot(...d) || 1; d = d.map(q => q / r); A = clamp(s.L / (r * r) * 1.6, 0, 2.2) * clamp((6 - r / Math.sqrt(s.L)) / 4, 0, 1); }
    const vv = [0, 1, 2].map(k => V[i * 3 + k] - (s ? V[s.i * 3 + k] : 0)), near = clamp((Math.hypot(...p) / (R * U) - 3) / 40, .06, 1), L = clamp(.75 * Math.sqrt(A), .02, 1.2); v.tails.forEach((t, k) => { const u = t.material.uniforms; t.visible = A > .01; u.uO.value.set(...p); u.uD.value.set(...d); u.uL.value = L * (k ? .62 : 1.15) * U; u.uW0.value = R * 1.4 * U; u.uW1.value = L * (k ? .17 : .055) * U; const f = k ? -.028 * L * U : 0; u.uK.value.set(vv[0] * f, vv[1] * f, vv[2] * f); u.uA.value = Math.min(A, 1.3) * (k ? .55 : .8) * Math.sqrt(near); });
    v.cor.position.set(...p); v.cor.material.uniforms.uSize.value = R * (3 + 10 * Math.min(A, 1)) * U; v.cor.material.uniforms.uA.value = Math.min(A, 1) * .9 * near;
  }
  updateParticles(w, X, stars) {
    const P = this.P, u = this.pu, A = this.pa; if (!P) return; const N = P.N, p = A.p.array, x = A.x.array; let loc = false; const rel = P.nA - P.nPool, t = opt_t(this);
    if (this.pVer !== P.version) { this.pVer = P.version; const v = A.v.array; for (let i = 0; i < N; i++) { const k = i * 3, kd = P.kind[i]; x[i * 4] = kd ? P.size[i] : 0; x[i * 4 + 1] = kd === LOCAL ? 2 : i >= P.nA ? 1 : 0; x[i * 4 + 2] = P.born[i]; if (kd !== LOCAL) { p[k] = P.x[k]; p[k + 1] = P.x[k + 1]; p[k + 2] = P.x[k + 2]; } v[k] = P.v[k]; v[k + 1] = P.v[k + 1]; v[k + 2] = P.v[k + 2]; } A.c.array.set(P.col); A.v.needsUpdate = A.c.needsUpdate = A.x.needsUpdate = A.p.needsUpdate = true; }
    const byId = new Map(this.lb.map(l => [l.id, l])), o = this.pd;
    for (let i = rel; i < P.nA; i++) if (P.kind[i] === LOCAL) { loc = true; const l = byId.get(P.host[i]); if (!l || !P.localAt(i, t, o)) { x[i * 4] = 0; continue; } x[i * 4] = P.size[i]; const d = Math.hypot(o[0], o[1], o[2]), f = l.star ? Math.sqrt(Math.sqrt(d ** 4 + (1.2 * l.Rd * (w.meta[l.i]?.kind === 'bh' ? 2 : 1)) ** 4)) / d : this.dc(l, d) / d, k = i * 3; p[k] = l.d[0] + o[0] * f; p[k + 1] = l.d[1] + o[1] * f; p[k + 2] = l.d[2] + o[2] * f; }
    if (loc) A.p.needsUpdate = A.x.needsUpdate = true;
    u.uTau.value.set(t - P.ch[0].t, t - P.ch[1].t); u.uCam.value.set(...this.camPos); u.uPx.value = this.pr * 1.5; u.uClock.value = this.clock; u.uS.value = this.s; u.uNL.value = this.lb.length;
    this.lb.forEach((l, i) => { u.uLp.value[i].set(...l.x); u.uLq.value[i].set(...l.d); u.uLr.value[i].set(l.R, l.Rd, l.xh, l.star ? 1 : 0); }); for (let k = 0; k < 4; k++) { const s = stars[k]; if (s) { u.uSP.value[k].set(X[s.i * 3], X[s.i * 3 + 1], X[s.i * 3 + 2]); u.uSL.value[k].set(...s.c.map(q => q * s.L)); } else u.uSL.value[k].set(0, 0, 0); }
  }
  overlays(w, X, o, focus, dist) {
    const g = this.grid; g.visible = o.grid;
    if (o.grid) { const u = g.material.uniforms, ext = dist * 3.2, cell = Math.pow(10, Math.floor(Math.log10(ext / 6))); u.uExt.value = ext * U; u.uCell.value = cell * U; u.uGo.value.set((focus[0] % (cell * 5)) * U, (focus[2] % (cell * 5)) * U); u.uOf.value.set((focus[0] - this.camPos[0]) * U, (focus[1] - dist * .1 - this.camPos[1]) * U, (focus[2] - this.camPos[2]) * U); const l = this.lb.slice().sort((a, b) => w.M[b.i] - w.M[a.i]).slice(0, 24); u.uNM.value = l.length; let mx = 0; l.forEach((q, i) => { const M = w.M[q.i], dep = Math.min(.55 * Math.pow(M, .2), 2) * dist * .75, s = Math.max(q.Rd * 1.6, dist * .05 * Math.min(Math.pow(M, .12), 2)); mx = Math.max(mx, dep); u.uM.value[i].set((q.d[0] - focus[0]) * U, (q.d[2] - focus[2]) * U, dep * U, s * U); }); u.uDep.value = (mx || 1) * U; }
    this.hz.forEach((m, k) => { const s = this.starL?.[k]; m.visible = !!(o.hz && s); if (!m.visible) return; const L = Math.sqrt(s.L), a = .95 * L, b = 1.67 * L, D = this.D, u = m.material.uniforms; m.position.set((D[s.i * 3] - this.camPos[0]) * U, (D[s.i * 3 + 1] - this.camPos[1]) * U, (D[s.i * 3 + 2] - this.camPos[2]) * U); m.scale.setScalar(b * U); u.uI.value = a / b; u.uOu.value = 1; });
    let n = 0; if (o.hill) for (const l of this.lb) { if (l.star || w.M[l.i] < 1e-8) continue; let m = this.hill[n]; if (!m) { m = this.add(new THREE.Mesh(this.sphere(48), this.mat(GLSL.planetV, GLSL.hillF, { uCol: { value: new V3() }, uRot: { value: new THREE.Matrix3() } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); m.renderOrder = 6; this.hill.push(m); } m.visible = true; m.position.set(...l.d.map((q, k) => (q - this.camPos[k]) * U)); m.scale.setScalar(this.dc(l, l.R * l.xh) * U); m.material.uniforms.uCol.value.set(...lin(w.meta[l.i].color)); n++; }
    for (; n < this.hill.length; n++) this.hill[n].visible = false;
  }
  render(side = 0) {
    const r = this.r; this.lines.geometry.instanceCount = this.nl; this.lineBuf.clearUpdateRanges(); this.lineBuf.addUpdateRange(0, this.nl * 15); this.lineBuf.needsUpdate = true; this.lines.visible = this.nl > 0;
    this.stars.geometry.setDrawRange(0, this.q.stars); this.stars.material.uniforms.uPx.value = this.pr; this.scene.updateMatrixWorld(true);
    r.setRenderTarget(this.rt0); r.setClearColor(0, 1); r.clear(true, true, false); r.render(this.scene, this.cam);
    const u = this.lensM.uniforms, t = Math.tan(this.cam.fov * Math.PI / 360); u.uT.value = this.rt0.texture; u.uZ.value = this.rt0.depthTexture; u.uSteps.value = this.q.bh; u.uTan.value.set(t * this.cam.aspect, t); u.uCamM.value.setFromMatrix4(this.cam.matrixWorld);
    const vis = (this.bh || []).filter(b => b.v.pix * 12 > .6); u.uN.value = vis.length; vis.forEach((b, i) => { u.uP.value[i].set(...b.p); u.uAx.value[i].set(...b.v.ax); u.uDisk.value[i].set(b.R * U, b.v.disk + (b.v.glow || 0), 0); });
    this.fsq.material = this.lensM; r.setRenderTarget(this.rt1); this.fsq.render(r); this.hook?.(r); this.bloom.renderToScreen = false; this.bloom.render(r, null, this.rt1, 0, false);
    this.outM.uniforms.uT.value = this.rt1.texture; this.outM.uniforms.uExp.value = this.exposure; this.outM.uniforms.uFade.value = this.fade; { const g = this.gw, q = g && !side && this.project(g.pos), z = this.outM.uniforms.uGW.value; if (q) z.set((q.x - this.ox) / this.w, 1 - (q.y - this.oy) / this.h, g.amp, g.t0 >= 0 ? this.clock - g.t0 : -1); else z.set(.5, .5, 0, -1); this.outM.uniforms.uAsp.value = this.w / this.h; }
    this.fsq.material = this.outM; r.setRenderTarget(null); if (this.rect) r.setViewport(this.rect[0], this.ch - this.rect[1] - this.rect[3], this.rect[2], this.rect[3]); else if (this.split) r.setViewport(side ? 0 : this.ox, side ? this.oy : 0, this.w, this.h); else r.setViewport(0, 0, this.cw, this.ch); this.fsq.render(r);
  }
}
const CTX = ['root', 'views', 'D', 'Rd', 'lb', 'bh', 'starL', 'dying', 'fx', 'P', 'pts', 'pa', 'pu', 'pVer', 'pd', 'simT'];
const opt_t = s => s.simT;
window.OrreryStage = Stage; window.OrreryLin = lin;
