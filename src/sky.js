/* ============================================================
   SKY - where an observer stands, which way the ground turns, how large and bright things look.
   Light is measured against sunlight at 1 AU = 1. Angles are in radians unless a name says otherwise.
   ============================================================ */
const Sky = (() => {
const { STARLIKE, KM } = Physics, { cross, norm, lum } = Data, TAU = 2 * Math.PI, D = Math.PI / 180, SID = 1 / 1.00273781191135448;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cl = (x, a, b) => Math.min(Math.max(x, a), b), at = (X, i) => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const CITIES = [['Cape Town', -33.92, 18.42], ['Johannesburg', -26.2, 28.05], ['Nairobi', -1.29, 36.82], ['London', 51.51, -.13], ['Reykjavik', 64.15, -21.94], ['New York', 40.71, -74.01], ['Rio de Janeiro', -22.91, -43.17], ['Mumbai', 19.08, 72.88], ['Tokyo', 35.68, 139.69], ['Sydney', -33.87, 151.21], ['South Pole', -89.9, 0]];
/* Equatorial J2000 to the app's axes: x to the equinox, y to the ecliptic pole. */
const equ = (ra, dec) => { const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec), e = 23.4393 * D; return [x, -y * Math.sin(e) + z * Math.cos(e), -(y * Math.cos(e) + z * Math.sin(e))]; };
const era = t => { const d = t * 365.25; return TAU * ((.779057273264 + .00273781191135448 * d + d % 1) % 1); };
const run = (r, t) => r[1] + TAU * (((t - r[0]) * 365.25 / r[2]) % 1);
/* How far the globe has turned. The real Earth follows the clock. After a change in day length, the turn carries on from where it was. */
function turn(m, t) {
  if (!m.rot) { if (m.key === 'earth') { if (Math.abs(m.spin / SID - 1) < 1e-7) return era(t); m.rot = [t, era(t), m.spin]; } else m.rot = [0, 0, m.spin || 1]; }
  if (Math.abs(m.rot[2] / (m.spin || 1) - 1) > 1e-9) m.rot = [t, run(m.rot, t), m.spin || 1]; return run(m.rot, t);
}
function axes(pole) { const p = norm(pole || [0, 1, 0]), r = Math.abs(p[0]) > .999 ? [0, 0, 1] : [1, 0, 0], k = dot(p, r), e = norm(r.map((q, i) => q - p[i] * k)); return [p, e, cross(p, e)]; }
const angle = (ax, d) => Math.atan2(dot(d, ax[2]), dot(d, ax[1]));
const prime = (ax, ph) => ax[1].map((q, k) => q * Math.cos(ph) + ax[2][k] * Math.sin(ph));
function stand(pole, ph, lat, lon, x, R) {
  const ax = axes(pole), a = ph + lon * D, b = lat * D, e = prime(ax, a), up = e.map((q, k) => q * Math.cos(b) + ax[0][k] * Math.sin(b)), east = cross(ax[0], e), north = cross(up, east); return { ax, ph, lat, lon, up, east, north, pos: x.map((q, k) => q + up[k] * R) };
}
const altaz = (o, d) => { const n = norm(d); return { alt: Math.asin(cl(dot(n, o.up), -1, 1)), az: Math.atan2(dot(n, o.east), dot(n, o.north)) }; };
const dirOf = (o, az, alt) => [0, 1, 2].map(k => o.up[k] * Math.sin(alt) + (o.east[k] * Math.sin(az) + o.north[k] * Math.cos(az)) * Math.cos(alt));
/* Local solar time, 0 to 24, and the turn that gives a chosen hour. */
const hourOf = (ax, ph, lon, sun) => (((ph + lon * D - angle(ax, sun)) / TAU + .5) % 1 + 1) % 1 * 24;
const turnFor = (ax, h, lon, sun) => angle(ax, sun) - lon * D + (h - 12) / 24 * TAU;
const width = (R, d) => 2 * Math.asin(Math.min(1, R / d));
const glow = m => m.key === 'moon' ? .12 : Math.min((m.albedo ?? .2) * (m.atm || ['jupiter', 'saturn', 'uranus', 'neptune', 'gas', 'hotgas'].includes(m.surf) ? 1.5 : 1.1), .9);
const lit = a => (Math.sin(a) + (Math.PI - a) * Math.cos(a)) / Math.PI;
/* Share of disc a (radius a) that disc b hides when the centres are s apart. */
function hidden(a, b, s) { if (s >= a + b) return 0; if (s <= Math.abs(a - b)) return b >= a ? 1 : (b / a) ** 2; const p = Math.acos(cl((s * s + a * a - b * b) / (2 * s * a), -1, 1)), q = Math.acos(cl((s * s + b * b - a * a) / (2 * s * b), -1, 1)); return cl((a * a * (p - Math.sin(2 * p) / 2) + b * b * (q - Math.sin(2 * q) / 2)) / (Math.PI * a * a), 0, 1); }
/* Share of star s that other bodies hide, seen from point x. */
function shade(w, X, s, x, skip, size) { const v = sub(at(X, s), x), d = Math.hypot(...v) || 1e-12, a = Math.asin(Math.min(1, w.R[s] / d)); let c = 0; shade.by = 0; for (let j = 0; j < w.n; j++) { if (j === s || skip === j) continue; const u = sub(at(X, j), x), l = Math.hypot(...u) || 1e-12; if (l >= d) continue; const b = Math.asin(Math.min(1, w.R[j] / l)); if (b < a * .05) continue; const z = hidden(a, b, Math.acos(cl(dot(u, v) / l / d, -1, 1))) * (size ? Math.min(1, (w.R[j] / size) ** 2) : 1); if (z > c) { c = z; shade.by = b; } } return c; }
/* Everything the observer on body h could see. */
function survey(w, X, h, o) {
  const st = [], out = []; for (let i = 0; i < w.n; i++) { const L = lum(w.meta[i], w.R[i]); if (L > 0 && i !== h) st.push([i, L]); }
  for (let i = 0; i < w.n; i++) {
    if (i === h) continue; const m = w.meta[i], v = sub(at(X, i), o.pos), d = Math.hypot(...v) || 1e-12, dir = v.map(q => q / d), a = altaz(o, dir); let E = 0, cover = 0, dim = 0; const s = st.find(q => q[0] === i);
    if (s) { cover = shade(w, X, i, o.pos, h); E = s[1] / (d * d) * Math.max(1 - cover, shade.by < .02 ? 2e-5 : 0); } else if (!STARLIKE[m.kind]) { let sum = 0; for (const [j, L] of st) { const u = sub(at(X, j), at(X, i)), l = Math.hypot(...u) || 1e-12, f = L / (l * l), c = shade(w, X, j, at(X, i), i, w.R[i]); sum += f; dim += f * c; E += f * (1 - c) * glow(m) * Math.min(1, (w.R[i] / d) ** 2) * lit(Math.acos(cl(-dot(u, dir) / l, -1, 1))); } dim = sum ? dim / sum : 0; }
    out.push({ i, id: m.id, d, dir, alt: a.alt, az: a.az, w: width(w.R[i], d), E, star: !!s, cover, dim });
  }
  return out;
}
const mag = E => E > 0 ? -26.74 - 2.5 * Math.log10(E) : 99;
const table = (T, x) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, b] = [T[i], T[i + 1]]; return a[1] + (b[1] - a[1]) * cl((x - a[0]) / (b[0] - a[0]), 0, 1); };
/* Measured brightness of the ground against the height of the Sun, as powers of ten. */
const DUSK = [[-18, -8.6], [-15, -8], [-12, -7.1], [-9, -5.8], [-6, -4.5], [-3, -3.3], [0, -2.35], [5, -1.3], [10, -.9], [30, -.3], [90, 0]], LIM = [[-8.3, 6.6], [-7.1, 5.8], [-5.6, 4.6], [-4.5, .5], [-3.3, -2.5], [-1.8, -4], [0, -9]];
/* A low Sun also lights the sky around it, so the eye adapts to more than the ground receives. */
const GLARE = [[-9, 0], [-6, .35], [-3, .95], [0, 1.45], [4, .95], [12, .45], [30, .1], [90, 0]], adapt = altDeg => 10 ** table(GLARE, altDeg);
const ground = (altDeg, air = 1) => air ? 10 ** table(DUSK, altDeg) : Math.max(0, Math.sin(altDeg * D)) + 1e-9; const faintest = E => table(LIM, Math.log10(Math.max(E, 1e-9)));
/* The hour when a direction is well up and the sky is as dark as it can be. */
function bestHour(o, sun, dir) { let b = [-1e9, 21]; for (let k = 0; k < 96; k++) { const h = k / 4, p = stand(o.ax[0], turnFor(o.ax, h, o.lon, sun), o.lat, o.lon, [0, 0, 0], 1), a = altaz(p, dir).alt / D, s = altaz(p, sun).alt / D, q = Math.min(a, 32) + (a > 8 ? 26 * cl((2 - s) / 12, 0, 1) : 0); if (q > b[0]) b = [q, h, a]; } return { hour: b[1], alt: b[2] }; }
/* The listed city that sees a direction highest, with the best hour there. */
const bestCity = (o, sun, dir) => CITIES.slice(0, -1).map((c, i) => ({ i, ...bestHour({ ax: o.ax, lat: c[1], lon: c[2] }, sun, dir) })).reduce((a, b) => b.alt > a.alt ? b : a);
const stars = b64 => { const s = atob(b64), n = s.length / 6, o = []; for (let i = 0; i < n; i++) { const c = k => s.charCodeAt(i * 6 + k); o.push({ dir: equ((c(0) * 256 + c(1)) / 65536 * TAU, ((c(2) * 256 + c(3)) / 65535 - .5) * Math.PI), mag: c(4) / 32 - 1.5, bv: c(5) / 100 - .4 }); } return o; };
const heat = bv => 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62));
return { SID, CITIES, D, equ, turn, axes, prime, stand, altaz, dirOf, hourOf, turnFor, width, hidden, survey, mag, ground, adapt, faintest, bestHour, bestCity, stars, heat, dot };
})();
