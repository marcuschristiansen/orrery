import test from 'node:test';
import assert from 'node:assert/strict';
import { Physics, Data, Sky, World, KM, starData } from './load.mjs';

const D = Math.PI / 180, yr = iso => (Date.parse(iso) - Date.UTC(2000, 0, 1, 12)) / (365.25 * 864e5), near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} got ${a}, wanted ${b} within ${e}`);
const see = (iso, lat, lon, change) => { const w = Data.solarSystem(new World(null), yr(iso)); change?.(w); const h = w.key('earth'), m = w.meta[h], x = [...w.X.subarray(h * 3, h * 3 + 3)], o = Sky.stand(m.pole, Sky.turn(m, w.t), lat, lon, x, w.R[h]), v = Sky.survey(w, w.X, h, o); return { w, o, h, get: k => v.find(q => q.i === w.key(k)) }; };
const put = km => w => { const j = w.key('jupiter') * 3, e = w.key('earth') * 3, s = Math.hypot(w.X[e], w.X[e + 1], w.X[e + 2]); for (let k = 0; k < 3; k++) w.X[j + k] = w.X[e + k] * (1 + km * KM / s); };
const deg = r => r / D;

test('Sun and Moon are about half a degree wide', () => { const s = see('2026-12-23T12:00Z', -33.92, 18.42); near(deg(s.get('sun').w), .542, .01, 'Sun'); near(deg(s.get('moon').w), .52, .045, 'Moon'); });
test('Jupiter at the distance of the Moon is 21 degrees wide and about 7,000 times brighter than a full Moon', () => {
  const s = see('2026-12-23T00:00Z', 0, 0, put(384400)), h = s.h, j = s.w.key('jupiter'), d = Math.hypot(...s.w.pairState(h, j).x); near(deg(Sky.width(s.w.R[j], d)), 21, .2);
  const x = [...s.w.X.subarray(h * 3, h * 3 + 3)], up = Data.norm(x), o = Sky.stand(up, 0, 90, 0, x, s.w.R[h]), q = Sky.survey(s.w, s.w.X, h, o).find(z => z.i === j); console.log('  times full Moon', (q.E / 2.45e-6).toFixed(0)); assert.ok(q.E / 2.45e-6 > 6000 && q.E / 2.45e-6 < 8500);
});
test('Jupiter at its real distance is only a point', () => { assert.ok(deg(see('2026-12-23T00:00Z', 0, 0).get('jupiter').w) * 3600 < 60); });
test('The Sun stands high in the north at noon in Cape Town at midsummer', () => {
  let best = { alt: -9 }; for (let k = 0; k < 288; k++) { const q = see(new Date(Date.parse('2026-12-21T06:00Z') + k * 3e5).toISOString(), -33.92, 18.42).get('sun'); if (q.alt > best.alt) best = { alt: q.alt, az: q.az, t: k }; }
  near(deg(best.alt), 79.5, 1, 'height'); near(deg(best.az), 0, 6, 'direction from north'); const at = 6 + best.t / 12; console.log('  noon at', at.toFixed(2), 'UTC'); near(at, 10.74, .15, 'time of noon (UTC)');
});
test('The pole star stays 51.5 degrees above London all night', () => { for (const h of ['18', '21', '23']) { const s = see(`2026-12-21T${h}:00Z`, 51.51, -.13), a = Sky.altaz(s.o, Sky.equ(37.95 * D, 89.264 * D)); near(deg(a.alt), 51.5, 1); near(deg(a.az), 0, 1.6); } });
/* Published UTC times: US Naval Observatory, Phases of the Moon. */
for (const [name, iso, want] of [['full', '2024-01-25T17:54Z', 180], ['new', '2024-04-08T18:21Z', 0], ['first quarter', '2025-01-06T23:56Z', 90], ['full', '2025-03-14T06:55Z', 180]]) test(`The Moon is ${name} on ${iso.slice(0, 10)}`, () => {
  const w = Data.solarSystem(new World(null), yr(iso)), e = w.key('earth'), lon = k => { const q = w.pairState(e, w.key(k)).x; return Math.atan2(-q[2], q[0]) / D; }; const a = ((lon('moon') - lon('sun') - want + 540) % 360 + 360) % 360 - 180; console.log('  phase error', a.toFixed(1), 'degrees'); near(a, 0, 8);
});
/* Sunrise and sunset times: 2024 almanac values for London and Cape Town, UTC. */
for (const [place, lat, lon, day, rise, set] of [['London', 51.51, -.13, '2024-06-20', 3.72, 20.36], ['London', 51.51, -.13, '2024-12-21', 8.07, 15.88], ['Cape Town', -33.92, 18.42, '2024-12-21', 3.53, 17.95]]) test(`Sunrise and sunset in ${place} on ${day}`, () => {
  const got = []; let was = null; for (let m = 0; m < 1440; m += 2) { const a = deg(see(new Date(Date.parse(day + 'T00:00Z') + m * 6e4).toISOString(), lat, lon).get('sun').alt) + .833; if (was !== null && was < 0 !== a < 0) got.push(m / 60); was = a; } console.log('  ', got.map(q => q.toFixed(2)).join(' and ')); near(got[0], rise, .1, 'sunrise'); near(got[1], set, .1, 'sunset');
});
test('A chosen local hour gives that hour back, from any place', () => { const s = see('2026-12-21T06:00Z', 0, 0), x = [0, 1, 2].map(k => s.w.X[k] - s.w.X[s.h * 3 + k]); for (const lon of [-120, 0, 151]) for (const h of [0, 6.5, 21]) near((Sky.hourOf(s.o.ax, Sky.turnFor(s.o.ax, h, lon, x), lon, x) - h + 36) % 24, 12, 1e-6); });
test('A longer day slows the sky without a jump', () => { const m = { key: 'earth', spin: Sky.SID }, a = Sky.turn(m, 27); m.spin = 2; const b = Sky.turn(m, 27), c = Sky.turn(m, 27 + 1 / 365.25), w = q => ((q / D % 360) + 360) % 360; near(w(b - a + 1e-9), 0, 1e-5); near(w(c - b), 180, 1e-3); });
test('One disc hides another by the right share', () => { assert.equal(Sky.hidden(1, 1, 3), 0); assert.equal(Sky.hidden(1, 1.1, 0), 1); near(Sky.hidden(1, .5, 0), .25, 1e-9); near(Sky.hidden(1, 1, 1), .391, .001); });
test('The Moon covers the Sun in Texas during the eclipse of 8 April 2024, within the accuracy of the Moon model', () => { let c = 9; for (let m = 0; m < 300; m += 5) { const s = see(new Date(Date.parse('2024-04-08T16:00Z') + m * 6e4).toISOString(), 32.78, -96.8), a = s.get('sun'), b = s.get('moon'); c = Math.min(c, deg(Math.acos(Math.min(1, Sky.dot(a.dir, b.dir))))); } console.log('  closest', c.toFixed(2), 'degrees'); assert.ok(c < 6); });
test('Best time finds a high body in a dark sky', () => { const s = see('2026-12-21T06:00Z', -33.92, 18.42), x = [0, 1, 2].map(k => s.w.X[k] - s.w.X[s.h * 3 + k]), n = x.map(q => -q), b = Sky.bestHour(s.o, x, n); assert.ok(b.alt > 25 && (b.hour > 20 || b.hour < 4), JSON.stringify(b)); });
test('The star list holds the brightest stars in the right places', () => { const L = Sky.stars(starData); assert.ok(L.length > 1500); for (const [n, ra, dec, mag] of [['Sirius', 101.287, -16.716, -1.44], ['Canopus', 95.988, -52.696, -.62], ['Vega', 279.235, 38.784, .03]]) { const d = Sky.equ(ra * D, dec * D), q = L.reduce((a, b) => Sky.dot(b.dir, d) > Sky.dot(a.dir, d) ? b : a); assert.ok(deg(Math.acos(Math.min(1, Sky.dot(q.dir, d)))) < .05, n); near(q.mag, mag, .05, n); } });
test('When a body never rises in one city, another city that sees it is chosen', () => { const s = see('2026-12-21T06:00Z', -33.92, 18.42), x = [0, 1, 2].map(k => s.w.X[k] - s.w.X[s.h * 3 + k]), n = s.o.ax[0]; assert.ok(Sky.bestHour(s.o, x, n).alt < 0); const c = Sky.bestCity(s.o, x, n); assert.equal(Sky.CITIES[c.i][0], 'Reykjavik'); near(c.alt, 64.15, .01); });
test('Totality is dark, but not as dark as midnight', () => { const s = see('2026-12-21T10:45Z', -23.4, 18.42, w => { const a = w.key('sun') * 3, e = w.key('earth') * 3, m = w.key('moon') * 3, d = [0, 1, 2].map(k => w.X[a + k] - w.X[e + k]), l = Math.hypot(...d); for (let k = 0; k < 3; k++) w.X[m + k] = w.X[e + k] + d[k] / l * .00238; }), q = s.get('sun'); assert.equal(q.cover, 1); assert.ok(q.E > 1e-5 && q.E < 1e-4); });
