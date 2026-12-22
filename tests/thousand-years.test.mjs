import test from 'node:test';
import assert from 'node:assert/strict';
import { Physics, Data, Forecast, World, Particles, G, KM, MEARTH, BASE, fresh, run, rel } from './load.mjs';

test('All planets and moons stay stable for 1,000 years', () => {
  const w = fresh(), e0 = w.energy(), n = w.n, a0 = w.meta.map((m, i) => i ? w.orbit(i, w.parents()[i]).a : 0), par0 = w.parents().join(); const c = performance.now();
  run(w, 1000); const drift = Math.abs(w.energy() / e0 - 1);
  console.log('  energy drift', drift.toExponential(2), 'in', ((performance.now() - c) / 1000).toFixed(1), 's;', w.n, 'bodies');
  assert.equal(w.n, n); assert.equal(w.parents().join(), par0); assert.ok(drift < 1e-5);
  w.meta.forEach((m, i) => { if (!i) return; const a = w.orbit(i, w.parents()[i]).a; assert.ok(Math.abs(a / a0[i] - 1) < 0.05, `${m.name} ${a / a0[i]}`); });
});

