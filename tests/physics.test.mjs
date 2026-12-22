import test from 'node:test';
import assert from 'node:assert/strict';
import { Physics, Data, Forecast, World, Particles, G, KM, MEARTH, BASE, fresh, run, rel } from './load.mjs';

test('Earth completes an orbit in 365.25 days within 1%', () => {
  const w = fresh(); let last = null, total = 0, t0 = w.t;
  while (total < 2 * Math.PI) { w.step(1); const s = rel(w, 'sun', 'earth').x, a = Math.atan2(-s[2], s[0]); if (last !== null) { let d = a - last; if (d < -3) d += 2 * Math.PI; total += d; } last = a; }
  const days = (w.t - t0) * 365.25; console.log('  period', days.toFixed(2), 'days'); assert.ok(Math.abs(days / 365.25 - 1) < 0.01);
});

test('Moons keep their real periods', () => {
  const w = fresh(); for (const [m, p, d] of [['moon', 'earth', 27.32], ['io', 'jupiter', 1.769], ['titan', 'saturn', 15.95], ['triton', 'neptune', 5.877]]) { const per = w.orbit(w.key(m), w.key(p)).period * 365.25; assert.ok(Math.abs(per / d - 1) < 0.03, `${m} ${per}`); }
});

test('Deleting the Sun sends planets off in straight lines', () => {
  const w = fresh(); w.removeAt(w.key('sun')); const i = w.key('mars'), v0 = [...w.V.slice(i * 3, i * 3 + 3)]; run(w, 5);
  const v1 = [...w.V.slice(i * 3, i * 3 + 3)], dot = v0.reduce((s, q, k) => s + q * v1[k], 0) / Math.hypot(...v0) / Math.hypot(...v1); console.log('  turn', (Math.acos(Math.min(1, dot)) * 57.3).toFixed(4), 'deg'); assert.ok(dot > 0.9999);
});

test('An equal-mass black hole does not change the orbits', () => {
  const a = fresh(), b = fresh(), s = b.key('sun'); b.meta[s].kind = 'bh'; b.R[s] = Data.bhR(1); b.ok = false; run(a, 20); run(b, 20);
  for (let k = 0; k < a.n * 3; k++) assert.ok(Math.abs(a.X[k] - b.X[k]) < 1e-9);
});

test('Save and load restore the exact state and the exact future', () => {
  const w = fresh(new Particles(300, 50, 200)); run(w, 0.5); for (let i = 0; i < 7; i++) w.step(1);
  const s = w.save(), x = w.X.slice(), px = w.P.x.slice(); run(w, 1); const fx = w.X.slice(), fp = w.P.x.slice(); w.load(s);
  assert.deepEqual(w.X.slice(0, w.n * 3), x.slice(0, w.n * 3)); assert.deepEqual(w.P.x, px); run(w, 1); assert.deepEqual(w.X.slice(0, w.n * 3), fx.slice(0, w.n * 3)); assert.deepEqual(w.P.x, fp);
});

test('Time runs backwards to the start', () => {
  const w = fresh(), x = w.X.slice(); w.collide = false; for (let i = 0; i < 2000; i++) w.step(1); for (let i = 0; i < 2000; i++) w.step(-1); let m = 0; for (let k = 0; k < w.n * 3; k++) m = Math.max(m, Math.abs(w.X[k] - x[k])); console.log('  worst error', m.toExponential(1), 'AU'); assert.ok(m < 1e-6);
});

const throwAt = (kms, mass, rkm) => {
  const w = fresh(new Particles(10, 10, 3000)), e = w.key('earth'), d = 0.004, v = kms / Physics.KMS;
  w.add({ name: 'Theia', kind: 'planet', surf: 'lava', spin: 1, pole: [0, 1, 0] }, [w.X[e * 3], w.X[e * 3 + 1] + d, w.X[e * 3 + 2]], [w.V[e * 3], w.V[e * 3 + 1] - v, w.V[e * 3 + 2]], mass * MEARTH, rkm * KM);
  const before = w.momentum(), evs = []; w.onEvent = q => evs.push(q); for (let i = 0; i < 400 && !evs.length; i++) w.step(1); return { w, evs, before, after: w.momentum() };
};
for (const [kms, m, r, type] of [[6, 0.107, 3390, 'merge'], [20, 1e-7, 200, 'crater'], [90, 0.8, 6000, 'shatter']]) test(`Collision at ${kms} km/s gives "${type}" and keeps mass and momentum`, () => {
  const { evs, before, after, w } = throwAt(kms, m, r); assert.equal(evs[0]?.type, type); assert.ok(Math.abs(after.m / before.m - 1) < 1e-12);
  const sc = MEARTH * 6; for (let k = 0; k < 3; k++) assert.ok(Math.abs(after.p[k] - before.p[k]) < 1e-6 * sc, `p${k} ${(after.p[k] - before.p[k]) / sc}`); console.log('  bodies', w.n);
});

test('A moon inside the Roche limit breaks up; a black hole absorbs mass', () => {
  const w = fresh(new Particles(10, 10, 3000)), s = w.key('saturn'), evs = []; w.onEvent = e => evs.push(e); const m0 = w.M[s], r = w.R[s] * 1.6, v = Math.sqrt(G * w.M[s] / r);
  w.add({ name: 'Doomed', kind: 'moon', spin: 1, pole: [0, 1, 0] }, [w.X[s * 3] + r, w.X[s * 3 + 1], w.X[s * 3 + 2]], [w.V[s * 3], w.V[s * 3 + 1], w.V[s * 3 + 2] + v], 1e-4 * MEARTH, 500 * KM); w.step(1); assert.equal(evs[0]?.type, 'roche');
  run(w, 1); let alive = 0; for (let i = 0; i < w.P.N; i++) if (w.P.kind[i] === Physics.LOCAL) alive++; console.log('  ring particles after one year', alive); assert.ok(alive > 300); assert.ok(w.M[w.key('saturn')] > m0);
});

test('Particle belts survive and stay in place', () => {
  const p = new Particles(4000, 2000, 2700), w = fresh(p), c = performance.now(); run(w, 100); let n = 0; for (let i = 0; i < p.nA; i++) if (p.kind[i]) n++; console.log('  100 years with 6,000 particles:', ((performance.now() - c) / 1000).toFixed(2), 's;', n, 'of 4000 left'); assert.ok(n > 3800);
});
