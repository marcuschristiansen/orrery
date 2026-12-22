import test from 'node:test';
import assert from 'node:assert/strict';
import { Physics, Data, Forecast, World, Particles, G, KM, MEARTH, BASE, fresh, run, rel } from './load.mjs';


const C = Physics.C;
test('The Sun becomes a red giant, swallows planets and ends as a white dwarf', () => {
  const w = fresh(new Particles(100, 20, 1500)), notes = [], ev = []; w.onNote = n => notes.push(n); w.onEvent = e => ev.push(e); w.startAge(0, 1 / 60); run(w, 55);
  const s = w.meta.findIndex(m => m.key === 'sun'); assert.equal(w.meta[s].kind, 'wd'); assert.ok(Math.abs(w.M[s] - .541) < .01, String(w.M[s])); assert.ok(notes.some(n => n.text === 'red giant')); assert.equal(notes.at(-1).type, 'nebula');
  console.log('  swallowed:', ev.filter(e => e.a.key === 'sun').map(e => e.b.name).join(', ')); assert.equal(w.key('mercury'), -1); assert.equal(w.key('venus'), -1); assert.ok(w.key('jupiter') >= 0);
});

test('The Sun keeps its size and heat when ageing starts', () => {
  const w = fresh(), r = w.R[0]; w.startAge(0, 1e-9); run(w, 1); assert.ok(Math.abs(w.R[0] / r - 1) < 1e-6); assert.ok(Math.abs(w.meta[0].T / 5772 - 1) < 1e-6); assert.ok(Math.abs(w.M[0] - 1) < 1e-6);
});

for (const [m, kind] of [[18, 'pulsar'], [40, 'bh']]) test(`A star of ${m} Suns explodes and leaves a ${kind}`, () => {
  const w = new World(null), notes = []; w.add({ name: 'Big', kind: 'star', T: 24000, pole: [0, 1, 0], spin: 3 }, [0, 0, 0], [0, 0, 0], m, 9 * Data.RSUN); w.add({ name: 'P', kind: 'planet', pole: [0, 1, 0], spin: 1 }, [30, 0, 0], [0, 0, Math.sqrt(G * m / 30)], MEARTH, 6371 * KM); w.onNote = n => notes.push(n);
  w.startAge(0, .1); run(w, 10); assert.equal(w.meta[0].kind, kind); assert.equal(notes.at(-1).type, 'supernova'); assert.ok(!w.orbit(1, 0).bound, 'the planet should fly free');
});

test('Fast tides push the Moon away, slow the Earth and keep momentum', () => {
  const w = fresh(), e = w.key('earth'), m = w.key('moon'), a0 = w.orbit(m, e).a, d0 = w.meta[e].spin, p0 = w.momentum(); w.extra.tide = 1e8; run(w, 4); const a1 = w.orbit(m, e).a, p1 = w.momentum();
  console.log('  Moon', (a0 / KM).toFixed(0), '->', (a1 / KM).toFixed(0), 'km; day', (d0 * 24).toFixed(2), '->', (w.meta[e].spin * 24).toFixed(2), 'h'); assert.ok(a1 > a0 * 1.01); assert.ok(w.meta[e].spin > d0); for (let k = 0; k < 3; k++) assert.ok(Math.abs(p1.p[k] - p0.p[k]) < 1e-12);
});

test('Tides at their real strength move the Moon by a few centimetres a year', () => {
  const w = fresh(), e = w.key('earth'), m = w.key('moon'), a = w.orbit(m, e).a, n = 2 * Math.PI / w.orbit(m, e).period, rate = 3 * .025 * w.M[m] / w.M[e] * (w.R[e] / a) ** 5 * n * a / KM * 1e5; console.log('  recession', rate.toFixed(2), 'cm per year'); assert.ok(rate > 1 && rate < 10);
});

test('Io is heated by tides to a few watts per square metre', () => { const w = fresh(), h = w.heat(w.key('io')); console.log('  Io', h.toFixed(2), 'W/m2'); assert.ok(h > .8 && h < 6); assert.ok(w.heat(w.key('callisto')) < .05); });

test('An orbit near a giant black hole turns at the rate that relativity predicts', () => {
  const M = 4.3e6, w = new World(null), a = 12, e = .4, s = Physics.orbitState(a, e, 0, 0, 0, 0, G * M); w.add({ name: 'BH', kind: 'bh', pole: [0, 1, 0] }, [0, 0, 0], [0, 0, 0], M, Data.bhR(M)); w.add({ name: 'P', kind: 'asteroid', pole: [0, 1, 0] }, s.x, s.v, 1e-12, 1e-7);
  const period = Math.sqrt(a ** 3 / M), want = 6 * Math.PI * G * M / (C * C * a * (1 - e * e)), at = []; w.base = period / 512; w.ok = false; let old = null;
  while (at.length < 9) { w.step(1); const { x, v } = w.pairState(0, 1), r = x[0] * v[0] + x[1] * v[1] + x[2] * v[2], g = Math.atan2(-x[2], x[0]); if (old && old.r < 0 && r >= 0) at.push(old.g + Math.atan2(Math.sin(g - old.g), Math.cos(g - old.g)) * old.r / (old.r - r)); old = { r, g }; }
  const d = at[8] - at[0], got = Math.atan2(Math.sin(d), Math.cos(d)) / 8; console.log('  turn per orbit', got.toFixed(5), 'predicted', want.toFixed(5)); assert.ok(Math.abs(got / want - 1) < .12);
});

test('Two black holes spiral together in the time that Peters predicts and lose mass as waves', () => {
  const M = 1e6, d = 2.5, w = new World(null), gm = G * 2 * M, v = Math.sqrt(gm / d * (1 + 6 * gm / (C * C * d))) / 2, ev = []; for (const s of [1, -1]) w.add({ name: 'B' + s, kind: 'bh', pole: [0, 1, 0] }, [s * d / 2, 0, 0], [0, 0, s * v], M, Data.bhR(M)); w.onEvent = e => ev.push(e);
  const T = 5 / 256 * C ** 5 * d ** 4 / (G ** 3 * M * M * 2 * M); let n = 0; while (!ev.length && n++ < 6000) w.step(1); console.log('  merged after', w.t.toFixed(2), 'years, predicted', T.toFixed(2)); assert.equal(ev[0]?.type, 'bhmerge'); assert.ok(Math.abs(w.t / T - 1) < .15); assert.ok(w.M[0] < 1.96 * M && w.M[0] > 1.9 * M);
});

test('The forecast finds nothing wrong with the normal system', () => {
  const w = fresh(new Particles(200, 50, 200)); if (!w.ok) w.prepare(); const r = Forecast.run(w.save(), [200, 50, 200], 60); assert.equal(r.ev.length, 0); assert.ok(r.bodies.every(b => !b.gone && b.freed === null), r.bodies.filter(b => b.freed !== null).map(b => b.name).join()); const e = r.bodies.find(b => b.key === 'earth'); assert.ok(Math.abs(e.to.period - 1) < .01); assert.ok(Math.abs(e.T1 - e.T0) < 2);
  run(w, 60); const k = r.snaps.at(-1); assert.ok(Math.abs(k.t - w.t) < 1e-9); assert.deepEqual(k.s.X, w.X.slice(0, w.n * 3));
});

test('The forecast reports that every planet is lost without the Sun', () => { const w = fresh(); w.removeAt(0); w.prepare(); const r = Forecast.run(w.save(), null, 60), p = r.bodies.filter(b => b.kind === 'planet'); console.log('  free:', p.filter(b => b.from.bound === false || b.freed !== null).length, 'of', p.length); assert.ok(r.bodies.find(b => b.key === 'earth').from.bound === false); });

test('A passing star does not make the forecast lose planets that the Sun still holds', () => {
  const w = fresh(); w.add({ name: 'Rogue', kind: 'star', T: 4600, pole: [0, 1, 0], spin: 20 }, [22, 2.4, -3.4], [-9, -.95, 0], .8, .78 * Data.RSUN); w.prepare(); const r = Forecast.run(w.save(), null, 40), s = r.bodies.find(b => b.key === 'saturn'); assert.equal(s.from.bound, true); assert.equal(s.from.host, 'Sun');
  const e = r.bodies.find(b => b.key === 'earth'), x = r.snaps.at(-1).s.extra; console.log('  Earth', (e.T1 - 273.15).toFixed(1), 'C in the report,', (x.earthT - 273.15).toFixed(1), 'C in the state'); assert.ok(Math.abs(e.T1 - x.earthT) < 12);
});
test('A large impact brings dust and cold, then the dust settles', () => { const w = fresh(); w.onTick = d => Data.tickEarth(w, d); Data.hitEarth(w, { a: { key: 'earth' }, b: {}, type: 'crater', m1: MEARTH, m2: MEARTH * 1e-8 }); run(w, 1); const c = w.extra.earthT; run(w, 25); console.log('  one year', (c - 273.15).toFixed(1), 'C, later', (w.extra.earthT - 273.15).toFixed(1)); assert.ok(c < 262); assert.ok(w.extra.earthT > 284); });
