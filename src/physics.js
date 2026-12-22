/* ============================================================
   PHYSICS - no DOM, no rendering. Units: AU, solar mass, year.
   ============================================================ */
const Physics = (() => {
const G = 4 * Math.PI ** 2, C = 63241.077, KM = 1 / 149597870.7, MEARTH = 3.0034893e-6, KMS = 4.740470;
const BASE = 1 / 512, ETA = 0.12, CAP = 160, FULL = 1 << 20, COMPACT_R = 1.5e-4;
const STARLIKE = { star: 1, wd: 1, ns: 1, pulsar: 1, magnetar: 1, bh: 1 };
const COMPACT = { ns: 1, pulsar: 1, magnetar: 1, bh: 1 };
const SUN_R = 695700 * KM, LSUN = 3.828e26, SI = { G: 6.6743e-11, M: 1.98847e30, AU: 1.495978707e11, YR: 31557600 };
const DEAD = 0, BELT = 1, TROJAN = 2, KUIPER = 3, FREE = 4, SWARM = 5, LOCAL = 6;

function kepler(x, y, z, vx, vy, vz, mu, dt, out) {
  const r0 = Math.hypot(x, y, z), v2 = vx * vx + vy * vy + vz * vz, rv = x * vx + y * vy + z * vz, sm = Math.sqrt(mu);
  const al = 2 / r0 - v2 / mu;
  let chi;
  if (al > 1e-9) {
    const P = 2 * Math.PI / (sm * Math.pow(al, 1.5));
    dt = dt % P; chi = sm * dt * al;
  } else if (al < -1e-9) {
    const a = 1 / al, s = Math.sign(dt) || 1;
    const arg = (-2 * mu * al * dt) / (rv + s * Math.sqrt(-mu * a) * (1 - r0 * al));
    chi = arg > 0 ? s * Math.sqrt(-a) * Math.log(arg) : sm * dt / r0;
    if (Math.abs(chi) > Math.abs(sm * dt / r0)) chi = sm * dt / r0;
  } else chi = sm * dt / r0;
  let c2 = 0.5, c3 = 1 / 6, r = r0;
  for (let k = 0; k < 24; k++) {
    const ps = chi * chi * al;
    if (ps > 1e-4) { const q = Math.sqrt(ps); c2 = (1 - Math.cos(q)) / ps; c3 = (q - Math.sin(q)) / (ps * q); }
    else if (ps < -1e-4) { const q = Math.sqrt(-ps); c2 = (1 - Math.cosh(q)) / ps; c3 = (Math.sinh(q) - q) / (-ps * q); }
    else { c2 = 0.5 - ps / 24; c3 = 1 / 6 - ps / 120; }
    r = chi * chi * c2 + rv / sm * chi * (1 - ps * c3) + r0 * (1 - ps * c2);
    const F = chi * chi * chi * c3 + rv / sm * chi * chi * c2 + r0 * chi * (1 - ps * c3) - sm * dt;
    let d = F / r; const lim = Math.max(1, Math.abs(chi));
    if (d > lim) d = lim; else if (d < -lim) d = -lim;
    chi -= d;
    if (Math.abs(d) < 1e-11 * (Math.abs(chi) + 1e-6)) break;
  }
  const f = 1 - chi * chi / r0 * c2, g = dt - chi * chi * chi / sm * c3;
  const X = f * x + g * vx, Y = f * y + g * vy, Z = f * z + g * vz, R = Math.hypot(X, Y, Z);
  const fd = sm / (R * r0) * (al * chi * chi * chi * c3 - chi), gd = 1 - chi * chi / R * c2;
  out[0] = X; out[1] = Y; out[2] = Z;
  out[3] = fd * x + gd * vx; out[4] = fd * y + gd * vy; out[5] = fd * z + gd * vz;
  return out;
}

/* Elements in radians; result in display axes (y = ecliptic north). */
function orbitState(a, e, i, node, peri, M, mu) {
  M = ((M % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 30; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-14) break; }
  const n = Math.sqrt(mu / (a * a * a)), b = Math.sqrt(1 - e * e), rr = 1 - e * Math.cos(E);
  const px = a * (Math.cos(E) - e), py = a * b * Math.sin(E), vx = -a * n * Math.sin(E) / rr, vy = a * n * b * Math.cos(E) / rr;
  const cO = Math.cos(node), sO = Math.sin(node), cw = Math.cos(peri), sw = Math.sin(peri), ci = Math.cos(i), si = Math.sin(i);
  const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si], Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  const f = (u, w) => { const X = P[0] * u + Q[0] * w, Y = P[1] * u + Q[1] * w, Z = P[2] * u + Q[2] * w; return [X, Z, -Y]; };
  return { x: f(px, py), v: f(vx, vy) };
}

function elements(rx, ry, rz, vx, vy, vz, mu) {
  const r = Math.hypot(rx, ry, rz), v2 = vx * vx + vy * vy + vz * vz, rv = rx * vx + ry * vy + rz * vz;
  const h = [ry * vz - rz * vy, rz * vx - rx * vz, rx * vy - ry * vx], h2 = h[0] ** 2 + h[1] ** 2 + h[2] ** 2;
  const en = v2 / 2 - mu / r, a = -mu / (2 * en);
  const ex = [(vy * h[2] - vz * h[1]) / mu - rx / r, (vz * h[0] - vx * h[2]) / mu - ry / r, (vx * h[1] - vy * h[0]) / mu - rz / r];
  const e = Math.hypot(...ex), p = h2 / mu;
  return { a, e, h, ev: ex, p, peri: p / (1 + e), apo: e < 1 ? p / (1 - e) : Infinity, period: a > 0 ? 2 * Math.PI * Math.sqrt(a * a * a / mu) : Infinity, r, v: Math.sqrt(v2), bound: en < 0 };
}

class Rng {
  constructor(s) { this.s = s >>> 0; }
  next() { let t = this.s = (this.s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next()); }
  dir() { const z = this.next() * 2 - 1, a = this.next() * 6.283185307, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; }
}

/* ---------- Life of a star: [progress, age in main-sequence lifetimes, radius, temperature, mass] ---------- */
const LOW = [[0, 0, .89, 5660, 1], [.2, .457, 1, 5772, 1], [.42, 1, 1.5, 5820, 1], [.5, 1.1, 2.6, 4950, 1], [.6, 1.2, 12, 4700, .99], [.72, 1.214, 256, 2650, .7], [.76, 1.2145, 11, 4750, .7], [.84, 1.224, 20, 4500, .7], [.97, 1.2249, 200, 3100, .56], [1, 1.225, 215, 3400, .541]];
const HIGH = [[0, 0, .8, 1.05, 1], [.2, .4, 1, 1, 1], [.45, 1, 2, .9, .95], [.6, 1.05, 25, .4, .9], [.75, 1.08, 85, .15, .85], [1, 1.12, 90, .145, .78]];
const PHASES = { low: [[0, 'main sequence star'], [.42, 'subgiant'], [.52, 'red giant'], [.74, 'helium-burning star'], [.86, 'red giant again']], high: [[0, 'main sequence star'], [.45, 'supergiant'], [.65, 'red supergiant']] };
const isHigh = m => m >= 8, msLife = m => 10 * Math.pow(Math.max(m, .08), -2.5);
function starTrack(m0, u) {
  const t = isHigh(m0) ? HIGH : LOW; u = Math.min(Math.max(u, 0), 1); let i = 0; while (i < t.length - 2 && u > t[i + 1][0]) i++;
  const a = t[i], b = t[i + 1], f = (u - a[0]) / (b[0] - a[0]), g = f * f * (3 - 2 * f), mx = (p, q) => Math.exp(Math.log(p) * (1 - g) + Math.log(q) * g);
  return { age: (a[1] + (b[1] - a[1]) * f) * msLife(m0), r: mx(a[2], b[2]), T: mx(a[3], b[3]), m: a[4] + (b[4] - a[4]) * g };
}
function starPhase(m0, u) { let p = ''; for (const [k, n] of PHASES[isHigh(m0) ? 'high' : 'low']) if (u >= k) p = n; return p; }
/* k2/Q: how strongly a body turns tidal flexing into heat */
const lossOf = m => STARLIKE[m.kind] ? 1e-6 : m.key === 'earth' ? .025 : ['jupiter', 'saturn', 'uranus', 'neptune', 'gas', 'hotgas', 'rogue'].includes(m.surf) ? 2e-5 : m.key === 'io' ? .015 : .003;

/* ---------- Test particles: feel gravity, exert none ---------- */
const TAB = 64;
class Particles {
  constructor(nBelt, nKuiper, nPool) {
    this.nA = nBelt + nPool; this.N = this.nA + nKuiper; this.nPool = nPool; this.poolAt = 0;
    const N = this.N;
    this.x = new Float64Array(N * 3); this.v = new Float64Array(N * 3); this.a = new Float64Array(N * 3);
    this.ts = new Float64Array(N); this.kind = new Uint8Array(N); this.col = new Float32Array(N * 3); this.size = new Float32Array(N);
    this.host = new Int32Array(N); this.mu = new Float64Array(N); this.t0 = new Float64Array(N); this.t1 = new Float64Array(N);
    this.born = new Float64Array(N).fill(-1e9);
    this.ch = [{ lo: 0, hi: this.nA, t: 0, at: null, every: 1 }, { lo: this.nA, hi: N, t: 0, at: null, every: 8 }];
    this.ticks = 0; this.version = 0; this.absorbed = 0; this.tab = new Float64Array(16 * (TAB + 1) * 3); this.o = new Float64Array(6);
  }
  static attractors(w) {
    const l = [];
    for (let i = 0; i < w.n; i++) if (w.M[i] > 1e-7) l.push({ id: w.meta[i].id, m: G * w.M[i], rc: Math.max(w.R[i], COMPACT[w.meta[i].kind] ? 1.5e-3 : 0), x: w.X[i * 3], y: w.X[i * 3 + 1], z: w.X[i * 3 + 2], vx: w.V[i * 3], vy: w.V[i * 3 + 1], vz: w.V[i * 3 + 2] });
    l.sort((p, q) => q.m - p.m); if (l.length > 14) l.length = 14; return l;
  }
  refresh(w) {
    const at = Particles.attractors(w);
    for (const c of this.ch) { c.at = at; c.t = w.t; this.table(at, at, 0); for (let i = c.lo; i < c.hi; i++) if (this.kind[i] && this.kind[i] !== LOCAL) this.acc(i, 0, at); }
    this.version++;
  }
  table(A, B, H) {
    const T = this.tab, na = A.length;
    for (let k = 0; k < na; k++) {
      const p = A[k], q = B[k];
      for (let j = 0; j <= TAB; j++) {
        const s = j / TAB, s2 = s * s, s3 = s2 * s, h0 = 2 * s3 - 3 * s2 + 1, h1 = (s3 - 2 * s2 + s) * H, h2 = 3 * s2 - 2 * s3, h3 = (s3 - s2) * H, o = (j * 16 + k) * 3;
        T[o] = h0 * p.x + h1 * p.vx + h2 * q.x + h3 * q.vx; T[o + 1] = h0 * p.y + h1 * p.vy + h2 * q.y + h3 * q.vy; T[o + 2] = h0 * p.z + h1 * p.vz + h2 * q.z + h3 * q.vz;
      }
    }
  }
  acc(i, j, at) {
    const T = this.tab, k3 = i * 3, X = this.x[k3], Y = this.x[k3 + 1], Z = this.x[k3 + 2], base = j * 48;
    let ax = 0, ay = 0, az = 0, mx = 0;
    for (let k = 0, n = at.length; k < n; k++) {
      const o = base + k * 3, dx = T[o] - X, dy = T[o + 1] - Y, dz = T[o + 2] - Z, d2 = dx * dx + dy * dy + dz * dz, q = at[k], d = Math.sqrt(d2);
      if (d < q.rc) { this.kind[i] = DEAD; this.absorbed++; return; }
      const f = q.m / (d2 * d); if (f > mx) mx = f;
      ax += dx * f; ay += dy * f; az += dz * f;
    }
    this.a[k3] = ax; this.a[k3 + 1] = ay; this.a[k3 + 2] = az; this.ts[i] = mx;
  }
  advance(c, w) {
    const H = w.t - c.t; if (H === 0 || !c.at) return;
    const B = Particles.attractors(w), byId = new Map(B.map(b => [b.id, b]));
    const A = c.at.filter(a => byId.has(a.id)), E = A.map(a => byId.get(a.id));
    this.table(A, E, H);
    const { x, v, a, kind, ts } = this, aH = Math.abs(H);
    for (let i = c.lo; i < c.hi; i++) {
      const kd = kind[i]; if (kd === DEAD) continue;
      if (kd === LOCAL) { this.checkLocal(i, w); continue; }
      let L = 1; const need = aH * Math.sqrt(ts[i]) / 0.16; while (L < TAB && L < need) L <<= 1;
      const h = H / L, st = TAB / L, k = i * 3;
      for (let s = 1; s <= L; s++) {
        v[k] += a[k] * h / 2; v[k + 1] += a[k + 1] * h / 2; v[k + 2] += a[k + 2] * h / 2;
        x[k] += v[k] * h; x[k + 1] += v[k + 1] * h; x[k + 2] += v[k + 2] * h;
        this.acc(i, s * st, E); if (!kind[i]) break;
        v[k] += a[k] * h / 2; v[k + 1] += a[k + 1] * h / 2; v[k + 2] += a[k + 2] * h / 2;
      }
      if (Math.abs(x[k]) > 2000 || Math.abs(x[k + 1]) > 2000 || Math.abs(x[k + 2]) > 2000) kind[i] = DEAD;
    }
    c.at = B; c.t = w.t; this.version++;
  }
  tick(w) { this.ticks++; for (const c of this.ch) if (this.ticks % c.every === 0) this.advance(c, w); }
  sync(w) { for (const c of this.ch) this.advance(c, w); }
  checkLocal(i, w) {
    const h = w.idx(this.host[i]);
    if (h < 0) { this.kind[i] = DEAD; return; }
    if (w.t > this.t1[i]) { this.kind[i] = DEAD; this.absorbed++; return; }
    const k = i * 3, o = kepler(this.x[k], this.x[k + 1], this.x[k + 2], this.v[k], this.v[k + 1], this.v[k + 2], this.mu[i], w.t - this.t0[i], this.o);
    const lim = STARLIKE[w.meta[h].kind] ? 0.4 : 0.5 * w.hill(h);
    if (Math.hypot(o[0], o[1], o[2]) > lim) this.release(i, h, w, o);
  }
  release(i, h, w, o) {
    const k = i * 3;
    for (let c = 0; c < 3; c++) { this.x[k + c] = o[c] + w.X[h * 3 + c]; this.v[k + c] = o[c + 3] + w.V[h * 3 + c]; this.a[k + c] = 0; }
    this.kind[i] = FREE; this.ts[i] = 0;
  }
  releaseHost(id, w) {
    const h = w.idx(id); if (h < 0) return;
    for (let i = 0; i < this.nA; i++) if (this.kind[i] === LOCAL && this.host[i] === id) {
      if (w.t > this.t1[i]) { this.kind[i] = DEAD; continue; }
      const k = i * 3; this.release(i, h, w, kepler(this.x[k], this.x[k + 1], this.x[k + 2], this.v[k], this.v[k + 1], this.v[k + 2], this.mu[i], w.t - this.t0[i], this.o));
    }
  }
  /* Adds one debris particle. With a host it moves on an exact two-body orbit until it leaves the host's reach. */
  spawn(w, host, px, py, pz, vx, vy, vz, col, size) {
    const i = this.nA - this.nPool + this.poolAt, k = i * 3; this.poolAt = (this.poolAt + 1) % this.nPool;
    this.col[k] = col[0]; this.col[k + 1] = col[1]; this.col[k + 2] = col[2]; this.size[i] = size; this.born[i] = Physics.clock(); this.ts[i] = 0; this.a[k] = this.a[k + 1] = this.a[k + 2] = 0;
    if (host < 0) { this.kind[i] = FREE; this.x[k] = px; this.x[k + 1] = py; this.x[k + 2] = pz; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz; return i; }
    const x = px - w.X[host * 3], y = py - w.X[host * 3 + 1], z = pz - w.X[host * 3 + 2], ux = vx - w.V[host * 3], uy = vy - w.V[host * 3 + 1], uz = vz - w.V[host * 3 + 2], mu = G * w.M[host];
    this.kind[i] = LOCAL; this.host[i] = w.meta[host].id; this.mu[i] = mu; this.t0[i] = w.t; this.t1[i] = Infinity;
    this.x[k] = x; this.x[k + 1] = y; this.x[k + 2] = z; this.v[k] = ux; this.v[k + 1] = uy; this.v[k + 2] = uz;
    const el = elements(x, y, z, ux, uy, uz, mu), rc = Math.max(w.R[host], COMPACT[w.meta[host].kind] ? 1.5e-3 : 0);
    if (el.peri < rc) {
      const T = el.bound ? el.period : 6 * Math.sqrt(el.r ** 3 / mu);
      if (el.bound || x * ux + y * uy + z * uz < 0) for (let s = 1; s <= 48; s++) {
        const o = kepler(x, y, z, ux, uy, uz, mu, T * s / 48, this.o);
        if (Math.hypot(o[0], o[1], o[2]) < rc) { this.t1[i] = w.t + T * s / 48; break; }
      }
    }
    return i;
  }
  /* Physical position at time t (absolute). Returns false if hidden. */
  localAt(i, t, o) {
    if (t > this.t1[i]) return false; const k = i * 3;
    kepler(this.x[k], this.x[k + 1], this.x[k + 2], this.v[k], this.v[k + 1], this.v[k + 2], this.mu[i], t - this.t0[i], o); return true;
  }
  save() {
    const c = a => a.slice();
    return { x: c(this.x), v: c(this.v), a: c(this.a), ts: c(this.ts), kind: c(this.kind), host: c(this.host), mu: c(this.mu), t0: c(this.t0), t1: c(this.t1), col: c(this.col), size: c(this.size), ticks: this.ticks, poolAt: this.poolAt, absorbed: this.absorbed, ch: this.ch.map(q => ({ t: q.t, at: q.at })) };
  }
  load(s) {
    for (const k of ['x', 'v', 'a', 'ts', 'kind', 'host', 'mu', 't0', 't1', 'col', 'size']) this[k].set(s[k]);
    this.ticks = s.ticks; this.poolAt = s.poolAt; this.absorbed = s.absorbed; s.ch.forEach((q, i) => { this.ch[i].t = q.t; this.ch[i].at = q.at; }); this.version++;
  }
}

/* ---------- Massive bodies ---------- */
const copyMeta = q => q.evo ? { ...q, evo: { ...q.evo } } : { ...q };
class World {
  constructor(particles) {
    this.X = new Float64Array(CAP * 3); this.V = new Float64Array(CAP * 3); this.A = new Float64Array(CAP * 3); this.F = new Float64Array(CAP * 3);
    this.M = new Float64Array(CAP); this.R = new Float64Array(CAP); this.Rc = new Float64Array(CAP); this.W = new Float64Array(CAP * 3); this.rq = new Float64Array(CAP); this.rm = new Float64Array(CAP); this.rank = new Uint8Array(CAP);
    this.g = new Int16Array(CAP); this.gp = new Int16Array(CAP); this.groups = []; this.meta = []; this.n = 0; this.t = 0; this.base = BASE;
    this.sX = new Float64Array(CAP * 3); this.sV = new Float64Array(CAP * 3); this.sA = new Float64Array(CAP * 3);
    this.P = particles || null; this.ok = false; this.steps = 0; this.sub = 0; this.nextId = 1; this.rng = new Rng(20261222); this.collide = true; this.ignore = false;
    this.hitA = -1; this.hitB = -1; this.hitRoche = false; this.near = false; this.onBefore = null; this.onEvent = null; this.onNote = null; this.onTick = null; this.extra = {}; this.hillC = null;
  }
  add(meta, x, v, m, r) {
    if (this.n >= CAP - 1) return -1;
    const i = this.n++; meta.id = meta.id || this.nextId++; if (meta.id >= this.nextId) this.nextId = meta.id + 1; this.meta[i] = meta; this.X.set(x, i * 3); this.V.set(v, i * 3); this.M[i] = m; this.R[i] = r; this.ok = false; return i;
  }
  idx(id) { for (let i = 0; i < this.n; i++) if (this.meta[i].id === id) return i; return -1; }
  key(k) { for (let i = 0; i < this.n; i++) if (this.meta[i].key === k) return i; return -1; }
  removeAt(i) {
    if (this.P) this.P.releaseHost(this.meta[i].id, this);
    this.X.copyWithin(i * 3, i * 3 + 3, this.n * 3); this.V.copyWithin(i * 3, i * 3 + 3, this.n * 3); this.M.copyWithin(i, i + 1, this.n); this.R.copyWithin(i, i + 1, this.n);
    this.meta.splice(i, 1); this.n--; this.ok = false;
  }
  prepare() {
    for (let i = 0; i < this.n; i++) {
      const k = this.meta[i].kind, m = this.M[i];
      this.rank[i] = k === 'bh' ? 3 : COMPACT[k] ? 2 : STARLIKE[k] ? 1 : 0;
      this.Rc[i] = this.rank[i] >= 2 ? Math.max(this.R[i], COMPACT_R) : this.R[i];
      this.rm[i] = Math.cbrt(m);
      this.rq[i] = this.rank[i] >= 2 || k === 'wd' || k === 'fragment' || this.R[i] < 300 * KM ? 0 : 2.44 * this.R[i] / Math.cbrt(m);
    }
    this.hillC = null; this.classify(); this.slow(); this.ok = true; if (this.P) this.P.refresh(this);
  }
  classify() {
    const { X, V, M, n, g, Rc, rank } = this, A1 = (this.base / ETA) ** 2; let any = false; this.near = false; const d2t = this.base * this.base * 9;
    for (let i = 0; i < n; i++) g[i] = -1;
    let ng = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = i * 3, b = j * 3, dx = X[a] - X[b], dy = X[a + 1] - X[b + 1], dz = X[a + 2] - X[b + 2], d2 = dx * dx + dy * dy + dz * dz;
      const q = A1 * G * (M[i] + M[j]), ux = V[a] - V[b], uy = V[a + 1] - V[b + 1], uz = V[a + 2] - V[b + 2], u2 = ux * ux + uy * uy + uz * uz;
      const c = Rc[i] + Rc[j], gr = rank[i] >= 2 || rank[j] >= 2 ? G * (M[i] + M[j]) / (5e-4 * C * C) : 0;
      if (d2 * d2 * d2 < q * q || d2 < A1 * u2 || d2 < 2.3 * c * c || d2 < gr * gr) {
        any = true; if (d2 < d2t * u2 + 40 * c * c) this.near = true;
        if (g[i] < 0 && g[j] < 0) g[i] = g[j] = ng++;
        else if (g[i] < 0) g[i] = g[j]; else if (g[j] < 0) g[j] = g[i];
        else if (g[i] !== g[j]) { const o = g[j], t = g[i]; for (let k = 0; k < n; k++) if (g[k] === o) g[k] = t; }
      }
    }
    this.groups.length = 0;
    if (any) { const map = new Map(); for (let i = 0; i < n; i++) if (g[i] >= 0) { if (!map.has(g[i])) { map.set(g[i], []); this.groups.push(map.get(g[i])); } map.get(g[i]).push(i); } }
  }
  slow() {
    const { X, M, A, n, g } = this; A.fill(0, 0, n * 3);
    for (let i = 0; i < n; i++) {
      const a = i * 3, gi = g[i], xi = X[a], yi = X[a + 1], zi = X[a + 2], mi = M[i]; let ax = 0, ay = 0, az = 0;
      for (let j = i + 1; j < n; j++) {
        if (gi >= 0 && gi === g[j]) continue;
        const b = j * 3, dx = X[b] - xi, dy = X[b + 1] - yi, dz = X[b + 2] - zi, d2 = dx * dx + dy * dy + dz * dz, f = G / (d2 * Math.sqrt(d2)), fj = f * M[j], fi = f * mi;
        ax += dx * fj; ay += dy * fj; az += dz * fj; A[b] -= dx * fi; A[b + 1] -= dy * fi; A[b + 2] -= dz * fi;
      }
      A[a] += ax; A[a + 1] += ay; A[a + 2] += az;
    }
  }
  /* Forces inside one close group. Returns the smallest squared timescale; records contact or tidal break-up. */
  fast(mem, lag = 0) {
    const { X, V, M, F, Rc, rq, rm, rank } = this, c = mem.length; let ts = Infinity, gr = false; const check = this.collide && !this.ignore;
    for (let p = 0; p < c; p++) { const a = mem[p] * 3; F[a] = F[a + 1] = F[a + 2] = 0; }
    for (let p = 0; p < c; p++) {
      const i = mem[p], a = i * 3;
      for (let q = p + 1; q < c; q++) {
        const j = mem[q], b = j * 3, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2];
        const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), rs = Rc[i] + Rc[j];
        if (check) {
          if (d < rs) { this.hitA = i; this.hitB = j; this.hitRoche = false; return -1; }
          const L = M[i] >= M[j] ? i : j, S = L === i ? j : i;
          if (rq[S] > 0 && d < rq[S] * rm[L] && (rank[L] >= 2 || M[S] < 0.3 * M[L])) {
            let dis = rank[L] >= 2;
            if (!dis) { const el = elements(dx, dy, dz, ux, uy, uz, G * (M[i] + M[j])); dis = el.peri > rs; }
            if (dis) { this.hitA = L; this.hitB = S; this.hitRoche = true; return -1; }
          }
        }
        const dd = d < rs ? rs : d, d3 = dd * dd * dd, f = G / d3, fj = f * M[j], fi = f * M[i];
        F[a] += dx * fj; F[a + 1] += dy * fj; F[a + 2] += dz * fj; F[b] -= dx * fi; F[b + 1] -= dy * fi; F[b + 2] -= dz * fi;
        if (rank[i] >= 2 || rank[j] >= 2) gr = true;
        const t1 = d3 / (G * (M[i] + M[j])), t2 = dd * dd / (ux * ux + uy * uy + uz * uz + 1e-30);
        if (t1 < ts) ts = t1; if (t2 < ts) ts = t2;
      }
    }
    return gr ? Math.min(ts, this.relativity(mem, lag)) : ts;
  }
  /* The Nobili-Roxburgh potential gives the first-order turn of an orbit and conserves energy. Two compact bodies also lose energy to gravitational waves. The velocity is half a step behind, so lag brings it up to date. */
  relativity(mem, lag) {
    const { X, V, M, F, Rc, rank, W } = this, c = mem.length, C2 = C * C; let ts = Infinity;
    for (let p = 0; p < c; p++) for (let k = mem[p] * 3, e = k + 3; k < e; k++) W[k] = V[k] + F[k] * lag;
    for (let p = 0; p < c; p++) for (let q = p + 1; q < c; q++) {
      const i = mem[p], j = mem[q]; if (rank[i] < 2 && rank[j] < 2) continue;
      const a = i * 3, b = j * 3, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], ux = W[b] - W[a], uy = W[b + 1] - W[a + 1], uz = W[b + 2] - W[a + 2];
      const d = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), Rc[i] + Rc[j]), mt = M[i] + M[j], gm = G * mt; if (gm / (C2 * d) < 1e-6) continue;
      const p1 = -6 * gm * gm / (C2 * d ** 4); let p2 = 0;
      if (rank[i] >= 2 && rank[j] >= 2) { const w = 6.4 * G ** 3 * M[i] * M[j] * mt / (C ** 5 * d ** 4); p2 = -w; ts = Math.min(ts, .04 / (w * w)); }
      const wi = M[j] / mt, wj = M[i] / mt, gx = p1 * dx + p2 * ux, gy = p1 * dy + p2 * uy, gz = p1 * dz + p2 * uz;
      F[a] -= gx * wi; F[a + 1] -= gy * wi; F[a + 2] -= gz * wi; F[b] += gx * wj; F[b + 1] += gy * wj; F[b + 2] += gz * wj;
    }
    return ts;
  }
  evolve(mem, h) {
    const { X, V, F } = this, H = Math.abs(h), c = mem.length; let s = 0, ts = this.fast(mem); if (ts < 0) return 0;
    while (s < FULL) {
      const w = ETA * Math.sqrt(ts); let st = FULL; while (st > 1 && (H * st / FULL > w || (s & (st - 1)))) st >>= 1;
      const dt = h * st / FULL, d2 = dt / 2;
      for (let p = 0; p < c; p++) { const a = mem[p] * 3; for (let k = a; k < a + 3; k++) { V[k] += F[k] * d2; X[k] += V[k] * dt; } }
      ts = this.fast(mem, d2); s += st; this.sub++;
      if (ts < 0) return s / FULL;
      for (let p = 0; p < c; p++) { const a = mem[p] * 3; for (let k = a; k < a + 3; k++) V[k] += F[k] * d2; }
    }
    return -1;
  }
  _try(h) {
    const { X, V, A, n, g } = this, m = n * 3, d = h / 2;
    for (let k = 0; k < m; k++) V[k] += A[k] * d;
    for (let i = 0; i < n; i++) if (g[i] < 0) { const a = i * 3; X[a] += V[a] * h; X[a + 1] += V[a + 1] * h; X[a + 2] += V[a + 2] * h; }
    let first = -1, hA = -1, hB = -1, hR = false;
    for (const mem of this.groups) { const r = this.evolve(mem, h); if (r >= 0 && (first < 0 || r < first)) { first = r; hA = this.hitA; hB = this.hitB; hR = this.hitRoche; } }
    if (first >= 0) { this.hitA = hA; this.hitB = hB; this.hitRoche = hR; return first; }
    this.slow(); for (let k = 0; k < m; k++) V[k] += A[k] * d;
    return -1;
  }
  stash() { const m = this.n * 3; for (let k = 0; k < m; k++) { this.sX[k] = this.X[k]; this.sV[k] = this.V[k]; this.sA[k] = this.A[k]; } }
  unstash() { const m = this.n * 3; for (let k = 0; k < m; k++) { this.X[k] = this.sX[k]; this.V[k] = this.sV[k]; this.A[k] = this.sA[k]; } }
  /* One macro step. If two bodies meet, the step ends exactly at contact. Returns the time advanced. */
  step(dir = 1, limit = Infinity) {
    if (!this.ok) this.prepare();
    const h = dir * this.base; this.stash();
    const r = this._try(h);
    if (r < 0) {
      if (limit < this.base) { this.unstash(); return -1; }
      this.finish(h); return this.base;
    }
    const a = this.hitA, b = this.hitB, ro = this.hitRoche; this.unstash();
    if (r * this.base > limit) return -1;
    if (r > 0) { this.ignore = true; this._try(h * r); this.ignore = false; this.t += h * r; this.steps++; }
    this.handleHit(a, b, ro); return r * this.base;
  }
  finish(h) {
    this.t += h; this.steps++; this.gp.set(this.g); const n = this.n; this.classify();
    for (let i = 0; i < n; i++) if ((this.g[i] < 0) !== (this.gp[i] < 0) || this.groups.length && this.g[i] !== this.gp[i]) { this.slow(); break; }
    if (this.steps % 32 === 0) { if (this.P) this.P.tick(this); this.tides(32 * h * (this.extra.tide || 1)); this.age(32 * h); if (this.onTick && h > 0) this.onTick(32 * h); }
  }
  /* Slow tidal change of orbits and spins, applied as small kicks that keep momentum. */
  tides(dt) {
    const { M, R, V, meta, n } = this, par = this.parents(); let any = false;
    for (let i = 0; i < n; i++) {
      const p = par[i]; if (p < 0 || COMPACT[meta[p].kind] || STARLIKE[meta[i].kind]) continue; const s = this.pairState(p, i), d = Math.hypot(...s.x); if (R[p] / d < .003 && R[i] / d < .001) continue;
      const mt = M[i] + M[p], el = elements(...s.x, ...s.v, G * mt); if (!el.bound || el.e > .95) continue; const nn = 2 * Math.PI / el.period, hl = Math.hypot(...el.h), hn = el.h.map(q => q / hl), mp = meta[p], mi = meta[i], pole = mp.pole || [0, 1, 0];
      const om = 2 * Math.PI * 365.25 / (mp.spin || 1), oz = om * (pole[0] * hn[0] + pole[1] * hn[1] + pole[2] * hn[2]), cap = (q, l) => Math.max(-l, Math.min(l, q));
      const da = cap(Math.tanh((oz - nn) / (.05 * nn)) * 3 * lossOf(mp) * M[i] / M[p] * (R[p] / el.a) ** 5 * nn * dt, .004), ks = 10.5 * lossOf(mi) * M[p] / M[i] * (R[i] / el.a) ** 5 * nn, de = cap(-ks * dt, .1);
      const rv = (s.x[0] * s.v[0] + s.x[1] * s.v[1] + s.x[2] * s.v[2]) / (d * d);
      if (Math.abs(da) > 1e-14 || Math.abs(de) > 1e-13) { any = true; for (let k = 0; k < 3; k++) { const q = s.v[k] * da / 2 + s.x[k] * rv * 2 * de; V[i * 3 + k] += q * M[p] / mt; V[p * 3 + k] -= q * M[i] / mt; } }
      if (!STARLIKE[mp.kind] && Math.abs(da) > 1e-14) { const dL = M[i] * M[p] / mt * Math.sqrt(G * mt * el.a) * da / 2, I = .33 * M[p] * R[p] ** 2, dw = cap(-dL / I / om, .05); mp.spin /= 1 + dw * Math.sign(om * oz || 1) * Math.sign(om); }
      const w0 = 2 * Math.PI * 365.25 / (mi.spin || 1), gap = Math.abs(w0) - nn, dw = 4.5 * lossOf(mi) * M[p] / M[i] * (R[i] / el.a) ** 3 * nn * nn * dt; if (dt > 0 && dw > 1e-12 * Math.abs(w0) && gap !== 0) mi.spin = 2 * Math.PI * 365.25 * Math.sign(w0) / (Math.abs(w0) - Math.sign(gap) * Math.min(dw, Math.abs(gap)));
    }
    return any;
  }
  /* Tidal heat reaching the surface, in W/m2 */
  heat(i, p) { if (p === undefined) p = this.parents()[i]; if (p < 0 || STARLIKE[this.meta[i].kind]) return 0; const e = this.orbit(i, p); if (!e.bound || e.e >= .95) return 0; const a = e.a * SI.AU, r = this.R[i] * SI.AU, w = 2 * Math.PI / (e.period * SI.YR), m = this.M[p] * SI.M; return 10.5 * lossOf(this.meta[i]) * SI.G * m * m * r ** 5 * w * e.e ** 2 / a ** 6 / (4 * Math.PI * r * r); }
  startAge(i, rate) { const m = this.meta[i]; if (m.kind !== 'star') return false; if (!m.evo) { const u = isHigh(this.M[i]) ? .2 : m.T < 4500 && this.R[i] > 10 * SUN_R ? .56 : .2, q = starTrack(this.M[i], u); m.evo = { u, m0: this.M[i] / q.m, r0: this.R[i] / q.r, T0: (m.T || 5772) / q.T, rate: 0, ph: starPhase(this.M[i], u) }; } m.evo.rate = rate; return true; }
  age(dt) {
    for (let i = 0; i < this.n; i++) {
      const m = this.meta[i], e = m.evo; if (!e || !e.rate || m.kind !== 'star') continue;
      const a = starTrack(e.m0, e.u); e.u += e.rate * dt; if (e.u < 0) e.u = 0; const b = starTrack(e.m0, e.u), hi = isHigh(e.m0), ph = starPhase(e.m0, Math.min(e.u, 1));
      this.M[i] *= b.m / a.m; this.R[i] = e.r0 * b.r; this.Rc[i] = this.R[i]; m.T = e.T0 * b.T; this.hillC = null;
      if (ph !== e.ph && dt > 0) { e.ph = ph; if (this.onNote) this.onNote({ type: 'phase', t: this.t, id: m.id, name: m.name, text: ph }); }
      if (e.u >= 1) {
        if (this.onBefore) this.onBefore(this); if (this.P) { this.P.sync(this); this.P.releaseHost(m.id, this); } const m1 = this.M[i], r1 = this.R[i], big = e.m0 > 25; delete m.evo;
        if (hi) { this.M[i] = big ? .35 * e.m0 : 1.4 + .02 * (e.m0 - 8); m.kind = big ? 'bh' : 'pulsar'; this.R[i] = big ? 2 * G * this.M[i] / (C * C) : 12 * KM; m.T = 60000; m.color = big ? '#ffb36b' : '#9fd0ff'; m.spin = 1e-6; if (big) m.quiet = true; }
        else { m.kind = 'wd'; this.R[i] = .0125 * SUN_R * Math.pow(this.M[i] / .6, -1 / 3); m.T = 60000; m.color = '#dfe9ff'; m.spin = .5; }
        this.hillC = null; this.ok = false; if (this.onNote) this.onNote({ type: hi ? 'supernova' : 'nebula', t: this.t, id: m.id, name: m.name, kind: m.kind, x: [...this.X.subarray(i * 3, i * 3 + 3)], r: r1, lost: m1 - this.M[i] });
      }
    }
  }
  /* State at a fraction of the next step, without changing the world. */
  peek(tau, outX, outV) {
    if (!this.ok) this.prepare();
    if (Math.abs(tau) < 1e-15) { outX.set(this.X); outV.set(this.V); return; }
    this.stash(); const sub = this.sub; this.ignore = true; this._try(tau); this.ignore = false; outX.set(this.X); outV.set(this.V); this.unstash(); this.sub = sub;
  }
  pairState(a, b) {
    const { X, V } = this, i = a * 3, j = b * 3;
    return { x: [X[j] - X[i], X[j + 1] - X[i + 1], X[j + 2] - X[i + 2]], v: [V[j] - V[i], V[j + 1] - V[i + 1], V[j + 2] - V[i + 2]] };
  }
  handleHit(a, b, roche) {
    if (this.onBefore) this.onBefore(this); if (this.P) this.P.sync(this);
    const { M, R, X, V, meta, rank } = this;
    let L = a, S = b; if (rank[b] > rank[a] || (rank[a] === rank[b] && M[b] > M[a])) { L = b; S = a; }
    const s = this.pairState(L, S), d = Math.hypot(...s.x), v = Math.hypot(...s.v), nx = s.x.map(q => q / (d || 1)), m1 = M[L], m2 = M[S], mt = m1 + m2;
    const lost = meta[S], keep = meta[L], vesc = Math.sqrt(2 * G * mt / (R[L] + R[S] || 1e-9));
    const ev = { t: this.t, a: { ...keep }, b: { ...lost }, m1, m2, r1: R[L], r2: R[S], dir: nx, v, vesc, idA: keep.id, idB: lost.id, energy: 0.5 * m1 * m2 / mt * v * v };
    const cx = [0, 0, 0], cv = [0, 0, 0];
    for (let k = 0; k < 3; k++) { cx[k] = (X[L * 3 + k] * m1 + X[S * 3 + k] * m2) / mt; cv[k] = (V[L * 3 + k] * m1 + V[S * 3 + k] * m2) / mt; }
    const sx = [X[S * 3], X[S * 3 + 1], X[S * 3 + 2]], sv = [V[S * 3], V[S * 3 + 1], V[S * 3 + 2]], sr = R[S], col = lost.dust || [0.7, 0.62, 0.54];
    const lid = keep.id; const absorb = () => { this.removeAt(S); const l = this.idx(lid); for (let k = 0; k < 3; k++) { X[l * 3 + k] = cx[k]; V[l * 3 + k] = cv[k]; } M[l] = mt; this.ok = false; return l; };
    if (roche) {
      ev.type = 'roche'; const l = absorb(), N = rank[L] >= 1 || lost.kind === 'star' ? 900 : 700, spread = Math.sqrt(2 * G * m2 / sr) * 0.35;
      if (this.P) for (let i = 0; i < N; i++) { const q = this.rng.dir(), u = Math.cbrt(this.rng.next()) * sr * 1.25, w = this.rng.dir(), e = spread * this.rng.next(); this.P.spawn(this, l, sx[0] + q[0] * u, sx[1] + q[1] * u, sx[2] + q[2] * u, sv[0] + w[0] * e, sv[1] + w[1] * e, sv[2] + w[2] * e, col, 0.6 + this.rng.next()); }
    } else if (rank[L] >= 1) {
      const l = absorb(), k = keep.kind; ev.type = 'absorb';
      if (k === 'bh') { if (lost.kind === 'bh') { M[l] = mt - .19 * m1 * m2 / mt; ev.type = 'bhmerge'; ev.waves = mt - M[l]; } R[l] = 2 * G * M[l] / (C * C); }
      else if (k === 'star' && rank[S] === 1) { R[l] = ev.r1 * Math.pow(mt / m1, 0.8); keep.T = (keep.T || 5772) * Math.pow(mt / m1, 0.55); keep.T = Math.min(keep.T, 40000); ev.type = 'starmerge'; }
      else if (COMPACT[k] && mt > 2.3) { keep.kind = 'bh'; keep.name = keep.name + ' (collapsed)'; R[l] = 2 * G * mt / (C * C); ev.type = 'collapse'; }
      if (rank[S] >= 1 && this.P) this.burst(l, cx, cv, nx, Math.max(ev.r1, ev.r2, 2e-3), vesc, 700, [1, 0.7, 0.45]);
    } else {
      const mu = m1 * m2 / mt, Q = 0.5 * mu * v * v / mt, rho = 1.684e6, R1 = Math.cbrt(3 * mt / (4 * Math.PI * rho)), gam = m2 / m1;
      const Qs = 1.9 * 0.8 * Math.PI * rho * G * R1 * R1 * Math.pow((gam + 1) ** 2 / (4 * gam), 1);
      const q = Q / Qs, frag = keep.kind === 'fragment' || lost.kind === 'fragment'; ev.q = q;
      let f = frag || v < 1.1 * vesc ? 1 : q < 1.8 ? 1 - 0.5 * q : Math.max(0.02, 0.1 * Math.pow(q / 1.8, -1.5));
      const rt = Math.cbrt(ev.r1 ** 3 + ev.r2 ** 3); let l = absorb(); R[l] = rt;
      if (gam < 0.02 && f > 0.5) { ev.type = 'crater'; if (this.P) this.burst(l, cx, cv, nx, rt, vesc, Math.min(260, 60 + 40 * Math.log10(1 + gam * 1e6)), col); }
      else if (f > 0.93) { ev.type = 'merge'; if (this.P) this.burst(l, cx, cv, nx, rt, vesc, 800, col); }
      else {
        ev.type = 'shatter'; ev.f = f; const K = f > 0.5 ? 4 : 8, rest = f > 0.5 ? (1 - f) * mt : mt, parts = []; let sum = 0;
        for (let i = 0; i < K; i++) { const w = 0.25 + this.rng.next(); parts.push(w); sum += w; }
        if (f > 0.5) { M[l] = f * mt; R[l] = rt * Math.cbrt(f); } else this.removeAt(l);
        const mom = [0, 0, 0], cen = [0, 0, 0], made = [], off = this.rng.next() * 6.28, sp = Math.max(vesc, v * 0.35);
        for (let i = 0; i < K; i++) {
          const z = 1 - 2 * (i + 0.5) / K, ph = off + i * 2.399963, sq = Math.sqrt(1 - z * z), u = [sq * Math.cos(ph), z, sq * Math.sin(ph)], mf = rest * parts[i] / sum, rf = rt * Math.cbrt(mf / mt), e = sp * (0.95 + 0.35 * this.rng.next());
          const j = this.add({ name: (f > 0.5 ? lost.name : keep.name) + ' fragment ' + (i + 1), kind: 'fragment', surf: 'lava', color: '#d98a5b', spin: 0.3 + this.rng.next(), pole: this.rng.dir(), seed: this.rng.next() * 100, dust: col, hot: 1, albedo: 0.1 }, u.map((c, k) => cx[k] + c * rt * 2.6), u.map((c, k) => cv[k] + c * e), mf, rf);
          if (j < 0) continue; made.push(j); for (let k = 0; k < 3; k++) { mom[k] += mf * u[k] * e; cen[k] += mf * u[k] * rt * 2.6; }
        }
        for (const j of made) for (let k = 0; k < 3; k++) { V[j * 3 + k] -= mom[k] / rest; X[j * 3 + k] -= cen[k] / rest; }
        if (this.P) this.burst(-1, cx, cv, nx, rt, Math.max(vesc, v * 0.5), 1200, col);
      }
    }
    ev.x = cx; ev.lost = this.idx(ev.idA) < 0; this.ok = false; if (this.onEvent) this.onEvent(ev); return ev;
  }
  burst(host, c, v, n, r, vesc, N, col) {
    for (let i = 0; i < N; i++) {
      const q = this.rng.dir(), b = 0.8 + this.rng.next() * 1.4; for (let k = 0; k < 3; k++) q[k] = q[k] + n[k] * b; const l = Math.hypot(...q) || 1, u = q.map(x => x / l);
      const e = vesc * (0.55 + 0.75 * Math.pow(this.rng.next(), 1.6)), rr = r * (1.08 + this.rng.next() * 0.5), t = this.rng.dir();
      this.P.spawn(this, host, c[0] + u[0] * rr, c[1] + u[1] * rr, c[2] + u[2] * rr, v[0] + (u[0] + t[0] * 0.7) * e * 0.8, v[1] + (u[1] + t[1] * 0.7) * e * 0.8, v[2] + (u[2] + t[2] * 0.7) * e * 0.8, col, 0.5 + this.rng.next());
    }
  }
  /* Dominant attractor: the smallest Hill sphere that contains the point, otherwise the strongest pull. */
  hills() {
    if (this.hillC) return this.hillC; const h = new Float64Array(this.n), { X, M, n } = this;
    for (let i = 0; i < n; i++) { let best = 0, r = Infinity; for (let j = 0; j < n; j++) if (M[j] > M[i] * 1.0000001) { const d = Math.hypot(X[i * 3] - X[j * 3], X[i * 3 + 1] - X[j * 3 + 1], X[i * 3 + 2] - X[j * 3 + 2]), f = M[j] / (d * d); if (f > best) { best = f; r = d * Math.cbrt(M[i] / (3 * M[j])); } } h[i] = r; }
    return h;
  }
  hill(i) { const h = this.hills()[i]; return isFinite(h) ? h : 50; }
  dominant(x, y, z, m, skip, hills, X = this.X) {
    const { M, n } = this; hills = hills || this.hills(); let bi = -1, bh = Infinity, bj = -1, bf = 0;
    for (let j = 0; j < n; j++) {
      if (j === skip || M[j] < m || (M[j] === m && skip >= 0 && j > skip)) continue;
      const d = Math.hypot(x - X[j * 3], y - X[j * 3 + 1], z - X[j * 3 + 2]), f = M[j] / (d * d || 1e-30);
      if (f > bf) { bf = f; bj = j; } if (isFinite(hills[j]) && d < hills[j] && hills[j] < bh) { bh = hills[j]; bi = j; }
    }
    return bi >= 0 ? bi : bj;
  }
  /* A satellite is inside its host's Hill sphere and bound to it. */
  /* The body that i really orbits: the strongest local pull if bound to it, or else the star that holds it most tightly. */
  host(i, p) {
    if (p >= 0 && this.orbit(i, p).bound) return p; let best = -1, e0 = 0;
    for (let j = 0; j < this.n; j++) if (j !== i && STARLIKE[this.meta[j].kind] && this.M[j] > this.M[i]) { const s = this.pairState(j, i), E = (s.v[0] ** 2 + s.v[1] ** 2 + s.v[2] ** 2) / 2 - G * (this.M[i] + this.M[j]) / Math.hypot(...s.x); if (E < e0) { e0 = E; best = j; } }
    return best;
  }
  isSat(i, p, hills) { if (p < 0 || STARLIKE[this.meta[p].kind]) return false; const s = this.pairState(p, i), d = Math.hypot(...s.x); return d < hills[p] && (s.v[0] ** 2 + s.v[1] ** 2 + s.v[2] ** 2) / 2 < G * (this.M[i] + this.M[p]) / d; }
  parents(X = this.X) { const h = this.hills(), o = []; for (let i = 0; i < this.n; i++) o.push(this.dominant(X[i * 3], X[i * 3 + 1], X[i * 3 + 2], this.M[i], i, h, X)); return o; }
  orbit(i, p) { const s = this.pairState(p, i); return elements(...s.x, ...s.v, G * (this.M[i] + this.M[p])); }
  energy() {
    const { X, V, M, n } = this; let e = 0;
    for (let i = 0; i < n; i++) { const a = i * 3; e += 0.5 * M[i] * (V[a] ** 2 + V[a + 1] ** 2 + V[a + 2] ** 2); for (let j = i + 1; j < n; j++) { const b = j * 3; e -= G * M[i] * M[j] / Math.hypot(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2]); } }
    return e;
  }
  momentum() { const p = [0, 0, 0]; let m = 0; for (let i = 0; i < this.n; i++) { m += this.M[i]; for (let k = 0; k < 3; k++) p[k] += this.M[i] * this.V[i * 3 + k]; } return { p, m }; }
  save(withP = true) {
    const m = this.n * 3; return { t: this.t, n: this.n, X: this.X.slice(0, m), V: this.V.slice(0, m), M: this.M.slice(0, this.n), R: this.R.slice(0, this.n), meta: this.meta.map(copyMeta), steps: this.steps, nextId: this.nextId, rng: this.rng.s, extra: { ...this.extra }, P: withP && this.P ? this.P.save() : null };
  }
  load(s) {
    this.t = s.t; this.n = s.n; this.hillC = null; this.X.set(s.X); this.V.set(s.V); this.M.set(s.M); this.R.set(s.R); this.meta = s.meta.map(copyMeta); this.steps = s.steps; this.nextId = s.nextId; this.rng.s = s.rng; this.extra = { ...s.extra };
    if (this.P && s.P) { this.P.load(s.P); const v = this.P; const keep = v.refresh; v.refresh = () => { }; this.prepare(); v.refresh = keep; } else this.ok = false;
  }
}

/* Predicted paths on a scratch copy; satellites are folded into their planets unless one is selected. */
const scratch = new World(null);
function predict(w, id, T, maxPts = 420, budgetMs = 14) {
  const s = w.idx(id), par = w.parents(), hl = w.hills(), W = scratch; W.n = 0; W.meta = []; W.t = 0; W.collide = true; W.extra = {};
  const sat = i => w.isSat(i, par[i], hl);
  const root = s >= 0 && sat(s) ? par[s] : -1, ids = [], mAdd = new Map();
  for (let i = 0; i < w.n; i++) if (sat(i) && i !== s && par[i] !== root) mAdd.set(par[i], (mAdd.get(par[i]) || 0) + w.M[i]);
  for (let i = 0; i < w.n; i++) {
    if (sat(i) && i !== s && par[i] !== root) continue; if (w.meta[i].kind === 'fragment' && i !== s) continue;
    W.add({ id: w.meta[i].id, kind: w.meta[i].kind }, w.X.subarray(i * 3, i * 3 + 3), w.V.subarray(i * 3, i * 3 + 3), w.M[i] + (mAdd.get(i) || 0), w.R[i]); ids.push(w.meta[i].id);
  }
  W.base = Math.min(Math.max(T / 1200, 1e-7), 1 / 64);
  const paths = new Map(ids.map(i => [i, []])), rootId = root >= 0 ? w.meta[root].id : -1, gap = T / maxPts; let next = 0, end = null; const t0 = performance.now(); W.onEvent = null; const P = W.P; W.P = null;
  const rec = () => { const r = rootId >= 0 ? W.idx(rootId) : -1; for (let i = 0; i < W.n; i++) { const p = paths.get(W.meta[i].id); if (!p) continue; const k = i * 3; if (r >= 0) p.push(W.X[k] - W.X[r * 3], W.X[k + 1] - W.X[r * 3 + 1], W.X[k + 2] - W.X[r * 3 + 2]); else p.push(W.X[k], W.X[k + 1], W.X[k + 2]); } };
  W.onEvent = e => { if (e.idA === id || e.idB === id) end = e; };
  while (W.t < T && !end) { if (W.t >= next) { rec(); next += gap; } W.step(1); if (performance.now() - t0 > budgetMs) break; }
  if (!end) rec(); W.P = P; return { paths, rootId, end: end ? { type: end.type, idA: end.idA, idB: end.idB, t: end.t } : null, T: W.t };
}

return { SUN_R, SI, LSUN, starTrack, starPhase, msLife, isHigh, copyMeta, G, C, KM, MEARTH, KMS, BASE, STARLIKE, COMPACT, DEAD, BELT, TROJAN, KUIPER, FREE, SWARM, LOCAL, kepler, orbitState, elements, Rng, Particles, World, predict, clock: () => 0 };
})();
