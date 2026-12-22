/* ============================================================
   FORECAST - runs a copy of the system ahead and records what happened to each body.
   ============================================================ */
const Forecast = (() => {
const { BASE, STARLIKE, World, Particles, COMPACT } = Physics;
const mark = (w, i, par) => { const h = w.host(i, par[i]), p = h >= 0 ? h : par[i], o = p >= 0 ? w.orbit(i, p) : null; return { p: p >= 0 ? w.meta[p].id : -1, host: p >= 0 ? w.meta[p].name : '', bound: !!o?.bound, a: o?.a, e: o?.e, period: o?.period, sat: w.isSat(i, p, w.hills()) }; };
function start(state, sizes, T) {
  const w = new World(state.P && sizes ? new Particles(...sizes) : null); w.load(state.P && sizes ? state : { ...state, P: null }); if (!w.ok) w.prepare();
  const par = w.parents(), f = { w, t0: w.t, T, ev: [], notes: [], snaps: [], next: w.t, gap: T / 40, last: 0, bodies: new Map(), tail: Math.min(20, T * .1), win: new Map(), climate: [0, 0] };
  for (let i = 0; i < w.n; i++) { const m = w.meta[i]; if (m.kind === 'fragment') continue; const from = mark(w, i, par), c = Data.climate(w, i); let T0 = c.surf; if (from.bound && STARLIKE[w.meta[w.idx(from.p)].kind] && c.F > 0) { const r = Math.hypot(...w.pairState(w.idx(from.p), i).x); T0 = Math.max(T0 * Math.pow(r * r / (from.a ** 2 * Math.sqrt(1 - from.e ** 2)), .25), 3); }
    f.bodies.set(m.id, { id: m.id, key: m.key, name: m.name, kind: m.kind, from, T0, spin0: m.spin, loose: 0, freed: null, heat: 0 }); }
  w.onBefore = () => { if (f.snaps.length < 74) f.snaps.push({ t: w.t, s: w.save(), tag: 'event' }); };
  w.onTick = dt => Data.tickEarth(w, dt); w.onEvent = e => { Data.hitEarth(w, e); f.ev.push(e); const b = f.bodies.get(e.idB); if (b && !b.gone) b.gone = { t: e.t, type: e.type, by: e.a.name, v: e.v }; if (e.lost) { const a = f.bodies.get(e.idA); if (a && !a.gone) a.gone = { t: e.t, type: e.type, by: e.b.name, v: e.v }; } };
  w.onNote = n => { Data.novaEarth(w, n); f.notes.push(n); }; return f;
}
function check(f) {
  const { w } = f, par = w.parents(), late = w.t > f.t0 + f.T - f.tail;
  for (let i = 0; i < w.n; i++) {
    const b = f.bodies.get(w.meta[i].id); if (!b || STARLIKE[b.kind] && b.from.p < 0) continue; const q = mark(w, i, par);
    if (!q.bound || q.a > 2000) { if (!b.loose) b.loose = w.t; if (b.freed === null && w.t - b.loose > .5) b.freed = b.loose; } else { b.loose = 0; b.freed = null; }
    if (b.kind === 'moon') { const h = w.heat(i, par[i]); if (h > 1.5 && b.heat <= 1.5 && b.key !== 'io' && !b.hotAt) b.hotAt = w.t; b.heat = Math.max(b.heat, h); }
    if (late && q.bound) { let s = f.win.get(b.id); if (!s) f.win.set(b.id, s = { n: 0, a: 0, e: 0 }); s.n++; s.a += q.a; s.e += q.e; }
    if (late && b.key === 'earth') { f.climate[0]++; f.climate[1] += Data.climate(w, i).F; }
  }
}
function step(f, ms) {
  const { w } = f, end = performance.now() + ms, T1 = f.t0 + f.T;
  while (w.t < T1) { if (w.t >= f.next) { f.snaps.push({ t: w.t, s: w.save() }); f.next += f.gap; } w.step(1); if (w.steps - f.last >= 64) { f.last = w.steps; check(f); } if ((w.steps & 15) === 0 && performance.now() > end) return (w.t - f.t0) / f.T; }
  return 1;
}
function finish(f) {
  const { w } = f, par = w.parents(); check(f); f.snaps.push({ t: w.t, s: w.save() }); const out = [];
  for (const b of f.bodies.values()) { const i = w.idx(b.id), r = { ...b }; if (i >= 0) { r.to = mark(w, i, par); const s = f.win.get(b.id); if (s?.n && r.to.bound) { r.to.a = s.a / s.n; r.to.e = s.e / s.n; const m = w.M[i] + w.M[w.idx(r.to.p)]; r.to.period = Math.sqrt(r.to.a ** 3 / m); } r.T1 = Data.climate(w, i).surf; r.spin1 = w.meta[i].spin; r.kind1 = w.meta[i].kind; if (b.key === 'earth' && f.climate[0]) { const F = f.climate[1] / f.climate[0], n = Data.climate(w, i); r.F = F; r.T1 = Math.max(n.F > 0 ? n.surf * Math.pow(F / n.F, .25) : n.surf, 36); } } out.push(r); }
  let made = 0; for (const m of w.meta) if (m.kind === 'fragment') made++;
  return { t0: f.t0, t1: w.t, bodies: out, ev: f.ev, notes: f.notes, snaps: f.snaps, made };
}
function run(state, sizes, T) { const f = start(state, sizes, T); while (step(f, 1000) < 1); return finish(f); }
return { start, step, finish, run };
})();
