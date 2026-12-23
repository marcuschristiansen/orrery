/* ============================================================
   DATA - JPL approximate elements (Standish), masses, radii, poles.
   ============================================================ */
const Data = (() => {
const { G, KM, MEARTH, KMS, C, orbitState } = Physics, D = Math.PI / 180, RSUN = 695700 * KM;
const J2000 = Date.UTC(2000, 0, 1, 12), YEAR_MS = 365.25 * 864e5;
const pole = (ra, dec) => { ra *= D; dec *= D; const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec), e = 23.4393 * D; return [x, -y * Math.sin(e) + z * Math.cos(e), -(y * Math.cos(e) + z * Math.sin(e))]; };
const P = [
  ['mercury', 'Mercury', 0.0553, 2439.7, 58.646, pole(281, 61.4), [0.38709927, 3.7e-7, 0.20563593, 1.906e-5, 7.00497902, -0.00594749, 252.2503235, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081], { surf: 'mercury', color: '#b5a594', albedo: 0.09, dust: [.62, .55, .5] }],
  ['venus', 'Venus', 0.815, 6051.8, -243.025, pole(272.76, 67.16), [0.72333566, 3.9e-6, 0.00677672, -4.107e-5, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418], { surf: 'venus', color: '#e6cf9f', albedo: 0.76, green: 507, atm: [[1.0, .82, .52], 1.15], dust: [.8, .65, .42] }],
  ['earth', 'Earth', 1, 6371, 0.9972696632, pole(0, 90), [1.00000261, 5.62e-6, 0.01671123, -4.392e-5, -1.531e-5, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0], { surf: 'earth', color: '#7fb2e5', albedo: 0.306, green: 34, atm: [[.27, .53, 1.0], 1.0], aurora: 1, dust: [.6, .52, .46] }],
  ['mars', 'Mars', 0.1074, 3389.5, 1.02596, pole(317.68, 52.89), [1.52371034, 1.847e-5, 0.0933941, 7.882e-5, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343], { surf: 'mars', color: '#d9835a', albedo: 0.25, green: 3, atm: [[.95, .62, .42], .28], dust: [.75, .4, .26] }],
  ['jupiter', 'Jupiter', 317.83, 69911, 0.41354, pole(268.06, 64.5), [5.202887, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106], { surf: 'jupiter', color: '#dcb890', albedo: 0.34, green: 55, atm: [[.9, .75, .6], .35], aurora: .6, dust: [.85, .7, .55] }],
  ['saturn', 'Saturn', 95.16, 58232, 0.44401, pole(40.59, 83.54), [9.53667594, -0.0012506, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794], { surf: 'saturn', color: '#e8d5a6', albedo: 0.34, green: 53, atm: [[.95, .85, .62], .3], ring: 'saturn', dust: [.85, .78, .6] }],
  ['uranus', 'Uranus', 14.536, 25362, -0.71833, pole(257.31, -15.18), [19.18916464, -0.00196176, 0.04725744, -4.397e-5, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.9542763, 0.40805281, 74.01692503, 0.04240589], { surf: 'uranus', color: '#a9dfe3', albedo: 0.3, green: 18, atm: [[.55, .85, .9], .5], ring: 'uranus', dust: [.6, .8, .85] }],
  ['neptune', 'Neptune', 17.147, 24622, 0.6713, pole(299.36, 43.46), [30.06992276, 0.00026291, 0.00859048, 5.105e-5, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664], { surf: 'neptune', color: '#5e8ff0', albedo: 0.29, green: 25, atm: [[.3, .5, 1], .55], dust: [.4, .55, .9] }],
  ['pluto', 'Pluto', 0.00218, 1188.3, -6.3872, pole(132.99, -6.16), [39.48211675, -0.00031596, 0.2488273, 5.17e-5, 17.14001206, 4.818e-5, 238.92903833, 145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482], { surf: 'pluto', color: '#d3bda4', albedo: 0.55, atm: [[.4, .55, .9], .12], dust: [.75, .65, .55] }],
];
const MOONS = [
  ['moon', 'Moon', 'earth', 384400, 0.0549, 0.0123, 1737.4, 5.145, 'luna', '#c9c7c2', .11],
  ['io', 'Io', 'jupiter', 421800, 0.0041, 0.01495, 1821.6, 0.05, 'io', '#e8d46e', .63],
  ['europa', 'Europa', 'jupiter', 671100, 0.009, 0.00804, 1560.8, 0.47, 'europa', '#d9cbb4', .67],
  ['ganymede', 'Ganymede', 'jupiter', 1070400, 0.0013, 0.02481, 2634.1, 0.2, 'ganymede', '#a89c8c', .43],
  ['callisto', 'Callisto', 'jupiter', 1882700, 0.0074, 0.01802, 2410.3, 0.2, 'callisto', '#8a7d6f', .17],
  ['enceladus', 'Enceladus', 'saturn', 238040, 0.0047, 1.81e-5, 252.1, 0.01, 'enceladus', '#f2f5f7', .81],
  ['rhea', 'Rhea', 'saturn', 527070, 0.001, 0.000386, 763.8, 0.35, 'icy', '#cfcac2', .7],
  ['titan', 'Titan', 'saturn', 1221870, 0.0288, 0.02252, 2574.7, 0.35, 'titan', '#e5b052', .22],
  ['iapetus', 'Iapetus', 'saturn', 3560820, 0.0286, 0.000302, 734.5, 15.5, 'iapetus', '#a8988a', .3],
  ['triton', 'Triton', 'neptune', 354759, 0.00002, 0.00358, 1353.4, 156.9, 'triton', '#d8c4bd', .76],
  ['charon', 'Charon', 'pluto', 19591, 0.0002, 0.000266, 606, 0.1, 'callisto', '#a9a29b', .35],
];
const nowYears = () => (Date.now() - J2000) / YEAR_MS;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); };
function basisFor(p) { const y = norm(p), ref = Math.abs(y[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(ref, y)), z = cross(x, y); return [x, y, z]; }

const MAPPED = new Set(['earth', 'moon', 'mars', 'jupiter', 'io', 'europa', 'ganymede', 'pluto']);
function solarSystem(w, t) {
  w.n = 0; w.meta = []; w.t = t; w.nextId = 1; w.rng.s = 20261222; w.steps = 0; w.extra = { earthT: 288, earthHit: 0, tide: 1, life: 1, dust: 0, rad: 0 };
  const T = t / 100;
  w.add({ key: 'sun', name: 'Sun', kind: 'star', T: 5772, color: '#ffd9a0', spin: 25.4, pole: pole(286.13, 63.87), seed: 3 }, [0, 0, 0], [0, 0, 0], 1, RSUN);
  for (const [key, name, m, r, spin, pl, e, ex] of P) {
    const a = e[0] + e[1] * T, ec = e[2] + e[3] * T, I = (e[4] + e[5] * T) * D, L = (e[6] + e[7] * T) * D, wp = (e[8] + e[9] * T) * D, O = (e[10] + e[11] * T) * D;
    const s = orbitState(a, ec, I, O, wp - O, L - wp, G * (1 + m * MEARTH));
    w.add({ key, name, kind: 'planet', ...(MAPPED.has(key) ? { map: key } : {}), spin, pole: pl, seed: key.length * 7.3 + m, ...ex }, s.x, s.v, m * MEARTH, r * KM);
  }
  MOONS.forEach(([key, name, par, a, e, m, r, inc, surf, color, albedo], i) => {
    const p = w.key(par), mu = G * (w.M[p] + m * MEARTH), days = t * 365.25;
    const mean = key === 'moon' ? (218.316 + 13.176396 * days - (83.353 + 0.1114 * days)) * D : i * 2.1 + Math.sqrt(mu / (a * KM) ** 3) * t;
    const s = orbitState(a * KM, e, inc * D, key === 'moon' ? (125.04 - 0.05295 * days) * D : i, key === 'moon' ? (83.353 + 0.1114 * days - 125.04 + 0.05295 * days) * D : i * 1.7, mean, mu);
    let f = q => q; if (key !== 'moon') { const b = basisFor(w.meta[p].spin < 0 ? w.meta[p].pole.map(q => -q) : w.meta[p].pole); f = q => [0, 1, 2].map(k => q[0] * b[0][k] + q[1] * b[1][k] + q[2] * b[2][k]); }
    const x = f(s.x), v = f(s.v), mm = m * MEARTH, fr = mm / (mm + w.M[p]);
    const per = 2 * Math.PI * Math.sqrt((a * KM) ** 3 / mu) * 365.25, pn = norm(cross(x, v));
    w.add({ key, name, kind: 'moon', ...(MAPPED.has(key) ? { map: key } : {}), surf, color, albedo, spin: per, pole: pn, seed: i * 3.7 + 1, dust: [.6, .57, .53], ...(key === 'titan' ? { atm: [[1, .66, .3], .9], green: 12 } : {}) },
      x.map((q, k) => w.X[p * 3 + k] + q * (1 - fr)), v.map((q, k) => w.V[p * 3 + k] + q * (1 - fr)), mm, r * KM);
    for (let k = 0; k < 3; k++) { w.X[p * 3 + k] -= x[k] * fr; w.V[p * 3 + k] -= v[k] * fr; }
  });
  recentre(w); if (w.P) belts(w); w.ok = false; return w;
}
function recentre(w) {
  let m = 0; const c = [0, 0, 0], v = [0, 0, 0];
  for (let i = 0; i < w.n; i++) { m += w.M[i]; for (let k = 0; k < 3; k++) { c[k] += w.M[i] * w.X[i * 3 + k]; v[k] += w.M[i] * w.V[i * 3 + k]; } }
  for (let i = 0; i < w.n; i++) for (let k = 0; k < 3; k++) { w.X[i * 3 + k] -= c[k] / m; w.V[i * 3 + k] -= v[k] / m; }
}
function belts(w) {
  const p = w.P, r = new Physics.Rng(77), s0 = w.key('sun'), jl = P[4][6], T = w.t / 100, LJ = (jl[6] + jl[7] * T) * D;
  p.kind.fill(0); p.poolAt = 0; p.ticks = 0; p.absorbed = 0; const nb = p.nA - p.nPool, nt = Math.min(600, nb >> 2);
  const put = (i, kind, a, e, inc, L, col, size) => {
    const O = r.next() * 6.2832, om = r.next() * 6.2832, s = orbitState(a, e, inc, O, om, L - O - om, G), k = i * 3;
    for (let c = 0; c < 3; c++) { p.x[k + c] = s.x[c] + w.X[s0 * 3 + c]; p.v[k + c] = s.v[c] + w.V[s0 * 3 + c]; }
    p.kind[i] = kind; p.col.set(col, k); p.size[i] = size; p.born[i] = -1e9;
  };
  const ray = s => Math.min(s * Math.sqrt(-2 * Math.log(1 - r.next())), s * 3);
  for (let i = 0; i < nb; i++) {
    const g = 0.75 + r.next() * 0.5, big = 0.45 + Math.pow(r.next(), 6) * 1.5;
    if (i < nt) { const side = r.next() < 0.6 ? 1 : -1; put(i, 2, 5.2 + r.gauss() * 0.04, ray(0.04), ray(0.13), LJ + side * (60 * D + r.gauss() * 0.16), [.5 * g, .43 * g, .38 * g], big); continue; }
    let a; do { a = 2.12 + r.next() * 1.2; } while ([[2.5, .025], [2.825, .02], [2.958, .015], [3.279, .03]].some(q => Math.abs(a - q[0]) < q[1]));
    const c = r.next() < (a - 2) / 1.3 ? [.52, .5, .48] : [.74, .6, .47]; put(i, 1, a, ray(0.09), ray(0.1), r.next() * 6.2832, c.map(q => q * g), big);
  }
  for (let i = p.nA; i < p.N; i++) { const u = r.next(), g = .7 + r.next() * .6, a = u < .25 ? 39.4 + r.gauss() * .2 : u < .85 ? 42 + r.next() * 5.5 : 46 + r.next() * 22, e = u < .25 ? .1 + r.next() * .15 : u < .85 ? ray(.05) : 1 - 36 / a + r.next() * .05; put(i, 3, a, Math.min(e, .6), ray(u < .85 ? .1 : .2), r.next() * 6.2832, [.5 * g, .55 * g, .66 * g], 0.6 + r.next() * .8); }
}

const starR = m => RSUN * (m < 1 ? Math.pow(m, 0.85) : Math.pow(m, 0.6));
const bhR = m => 2 * G * m / (C * C), SM = 1, ME = MEARTH;
const LIB = [
  ['Stars', [
    ['Red dwarf', { kind: 'star', T: 3100, color: '#ff9a5c', spin: 8 }, 0.2 * SM, 0.22 * RSUN], ['Sun-like star', { kind: 'star', T: 5772, color: '#ffd9a0', spin: 25 }, 1, RSUN],
    ['Blue giant', { kind: 'star', T: 24000, color: '#a9c6ff', spin: 3 }, 18, 9 * RSUN], ['Red giant', { kind: 'star', T: 3700, color: '#ff7a48', spin: 300 }, 1.3, 62 * RSUN],
    ['White dwarf', { kind: 'wd', T: 14000, color: '#dfe9ff', spin: .02 }, 0.65, 0.0125 * RSUN], ['Neutron star', { kind: 'ns', T: 60000, color: '#cfe0ff', spin: .0001 }, 1.4, 12 * KM],
    ['Pulsar', { kind: 'pulsar', T: 60000, color: '#9fd0ff', spin: 1e-6 }, 1.4, 12 * KM], ['Magnetar', { kind: 'magnetar', T: 60000, color: '#b7b4ff', spin: 6e-5 }, 1.6, 12 * KM]]],
  ['Black holes', [
    ['Stellar black hole', { kind: 'bh', color: '#ffb36b' }, 10, bhR(10)], ['Intermediate black hole', { kind: 'bh', color: '#ffb36b' }, 2000, bhR(2000)], ['Supermassive black hole', { kind: 'bh', color: '#ffb36b' }, 4.3e6, bhR(4.3e6)]]],
  ['Planets', [
    ['Rocky planet', { kind: 'planet', surf: 'mars', color: '#c79a7a', albedo: .2, atm: [[.8, .6, .45], .3], spin: 1.1, dust: [.7, .5, .4] }, .6 * ME, 5500 * KM],
    ['Ocean world', { kind: 'planet', surf: 'ocean', color: '#5ea6dd', albedo: .3, green: 34, atm: [[.27, .55, 1], 1], spin: .9, dust: [.5, .55, .6] }, 1.2 * ME, 6900 * KM],
    ['Lava world', { kind: 'planet', surf: 'lava', color: '#e2703a', albedo: .1, green: 800, atm: [[1, .35, .12], .4], spin: 2, dust: [.6, .35, .25] }, 1.4 * ME, 6800 * KM],
    ['Ice world', { kind: 'planet', surf: 'europa', color: '#cfe2ec', albedo: .65, atm: [[.6, .8, 1], .2], spin: 1.6, dust: [.8, .87, .92] }, .4 * ME, 5200 * KM],
    ['Super-Earth', { kind: 'planet', surf: 'ocean', color: '#7cc0b0', albedo: .3, green: 60, atm: [[.35, .75, .85], 1.3], spin: 1.4, dust: [.5, .55, .5] }, 6 * ME, 11000 * KM],
    ['Gas giant', { kind: 'planet', surf: 'gas', color: '#d9a87e', albedo: .4, atm: [[.9, .7, .5], .35], spin: .45, dust: [.85, .7, .55] }, 400 * ME, 72000 * KM],
    ['Hot Jupiter', { kind: 'planet', surf: 'hotgas', color: '#b0584c', albedo: .06, atm: [[.95, .4, .3], .6], spin: 3, dust: [.8, .4, .3] }, 250 * ME, 98000 * KM]]],
  ['Small bodies', [
    ['Moon', { kind: 'moon', surf: 'luna', color: '#c9c7c2', albedo: .12, spin: 20, dust: [.6, .58, .55] }, .0123 * ME, 1737 * KM],
    ['Asteroid', { kind: 'asteroid', surf: 'asteroid', color: '#a79a8a', albedo: .1, spin: .3, dust: [.6, .54, .48] }, 5e-10 * ME * 1e3, 120 * KM],
    ['Asteroid swarm', { kind: 'swarm', color: '#a79a8a' }, 0, 0.02],
    ['Comet', { kind: 'comet', surf: 'asteroid', color: '#bfe6ee', albedo: .05, spin: .5, dust: [.75, .85, .9] }, 4e-11 * ME, 12 * KM],
    ['Rogue planet', { kind: 'planet', surf: 'rogue', color: '#7f86a8', albedo: .3, atm: [[.35, .4, .75], .35], spin: .6, dust: [.4, .42, .55] }, 90 * ME, 60000 * KM]]],
];
const lum = (m, r) => m.kind === 'star' || m.kind === 'wd' ? (r / RSUN) ** 2 * ((m.T || 5772) / 5772) ** 4 : 0;
const dateOf = t => { const ms = J2000 + t * YEAR_MS; if (Math.abs(ms) < 8.6e15) { const d = new Date(ms), y = d.getUTCFullYear(); if (y >= 0 && y < 10000) return { d, text: d.getUTCDate() + ' ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth()] + ' ' + y, time: String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' UTC' }; return { text: 'Year ' + y.toLocaleString('en-ZA'), time: '' }; } return { text: 'Year ' + Math.round(2000 + t).toLocaleString('en-ZA'), time: '' }; };
/* Sunlight (Earth today = 1), balance temperature and surface temperature in kelvin */
function climate(w, i, heat = 0) {
  const m = w.meta[i]; if (Physics.STARLIKE[m.kind]) return { F: 0, eq: m.T || 0, surf: m.T || 0 }; let F = 0; const X = w.X;
  for (let j = 0; j < w.n; j++) if (j !== i) { const L = lum(w.meta[j], w.R[j]); if (L > 0) F += L / ((X[i * 3] - X[j * 3]) ** 2 + (X[i * 3 + 1] - X[j * 3 + 1]) ** 2 + (X[i * 3 + 2] - X[j * 3 + 2]) ** 2); }
  const eq = Math.max(Math.pow(278.6 ** 4 * Math.max(F, 0) * (1 - (m.albedo ?? .3)) + heat / 5.67e-8, .25), 3), g = (m.green || 0) * Math.min(1, F ** .6 || 0); return { eq, F, surf: Math.max(eq + g, m.key === 'earth' ? 36 : 3) };
}
/* Earth's slow state: temperature, impact dust and whether life survived */
function tickEarth(w, dt) {
  const x = w.extra, i = w.key('earth'); if (i < 0) return; x.dust = Math.min(x.dust || 0, 1) * Math.exp(-dt / 4); const T = climate(w, i).surf - 60 * x.dust; x.earthT += (T - x.earthT) * (1 - Math.exp(-dt / .2)); if (x.earthT > 390 || x.earthT < 200) x.dead = 1;
}
function hitEarth(w, ev) {
  if (ev.a.key !== 'earth' && ev.b.key !== 'earth') return; const x = w.extra, q = ev.m2 / (ev.m1 || 1); x.earthHit = Math.max(x.earthHit || 0, q); if (x.earthHit > 2e-3) { x.earthT = Math.max(x.earthT, 2300); x.dead = 1; }
  if (ev.a.key === 'earth' && (ev.type === 'crater' || ev.type === 'merge')) x.dust = Math.max(x.dust || 0, Math.min(Math.max((Math.log10(q) + 10.6) / 3, 0), 1));
}
function novaEarth(w, n) { const e = w.key('earth'), i = w.idx(n.id); if (n.type !== 'supernova' || e < 0 || i < 0) return; const d = Math.hypot(...w.pairState(i, e).x); if (d < 2000) { w.extra.earthT += 6e6 / Math.max(d, 1) ** 2; w.extra.earthHit = Math.max(w.extra.earthHit || 0, .01); w.extra.dead = 1; } }
return { tickEarth, hitEarth, novaEarth, MAPPED, climate, D, RSUN, solarSystem, recentre, nowYears, LIB, lum, starR, bhR, dateOf, norm, cross, basisFor };
})();
