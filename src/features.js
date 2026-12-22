
/* ---------- Card: one panel shared by reports, challenges and tours ---------- */
let cardEnd = null;
function card(title, body, acts = [], end = null) {
  const c = $('card'), x = el('button', 'cx', '×'), h = el('h2', '', title), a = el('div', 'ca'); x.setAttribute('aria-label', 'Close'); x.onclick = closeCard;
  for (const [t, fn, pri] of acts) { const b = el('button', 'btn' + (pri ? ' pri' : ''), t); b.onclick = fn; a.append(b); } c.replaceChildren(h, x, ...body, ...(acts.length ? [a] : [])); c.hidden = false; c.classList.toggle('dock', !tour.on); cardEnd = end;
}
function closeCard() { const e = cardEnd; cardEnd = null; $('card').hidden = true; if (e) e(); }

/* ---------- Jump ahead and report ---------- */
let job = null;
const span = y => y < 1 / 12 ? 'at once' : y < 1.5 ? `after ${Math.max(1, Math.round(y * 12))} month${Math.round(y * 12) > 1 ? 's' : ''}` : `after ${fmt(Math.round(y), 4)} years`;
const HIT = { roche: 'was torn apart by', absorb: 'fell into', starmerge: 'merged with', bhmerge: 'merged with', collapse: 'fell into', crater: 'hit', merge: 'merged with', shatter: 'was destroyed in a crash with' };
function tell(r) {
  const T = r.t1 - r.t0, L = [], say = (text, t, id, rank) => L.push({ text, t: t ?? r.t1, id, rank }), B = r.bodies.filter(b => b.kind !== 'asteroid' && b.kind !== 'comet' || !b.key), planets = B.filter(b => b.kind === 'planet'), gone = planets.filter(b => b.gone), freed = planets.filter(b => !b.gone && b.freed !== null && b.from.bound), adrift = planets.filter(b => !b.gone && !b.from.bound && !(b.to?.bound));
  for (const n of r.notes) say(n.type === 'phase' ? `${The(n.name)} became a ${n.text}` : n.type === 'supernova' ? `${The(n.name)} exploded as a supernova` : `${The(n.name)} became a white dwarf`, n.t, n.id, n.type === 'phase' ? 2 : 0);
  for (const b of B) if (b.gone) say(`${The(b.name)} ${HIT[b.gone.type] || 'was lost to'} ${the(b.gone.by)} ${span(b.gone.t - r.t0)}`, b.gone.t, null, b.kind === 'planet' || STARLIKE[b.kind] ? 0 : 3);
  if (freed.length > 3) say(`${freed.length} planets were thrown out: ${freed.map(b => b.name).join(', ')}`, Math.min(...freed.map(b => b.freed)), null, 0); else for (const b of freed) say(`${b.name} was ejected ${span(b.freed - r.t0)}`, b.freed, b.id, 0);
  if (adrift.length) say(adrift.length > 3 ? `${adrift.length} planets have no orbit and are drifting away` : `${adrift.map(b => b.name).join(' and ')} ${adrift.length > 1 ? 'have' : 'has'} no orbit`, r.t0, null, 0);
  for (const b of B) { if (b.gone || !b.to) continue; if (b.kind === 'moon' && b.from.sat && b.to.p !== b.from.p) say(b.to.bound ? `${The(b.name)} left ${the(b.from.host)} and now orbits ${the(b.to.host)}` : `${The(b.name)} escaped from ${the(b.from.host)}`, null, b.id, 2); if (b.hotAt) say(`${The(b.name)} turned volcanic ${span(b.hotAt - r.t0)}`, b.hotAt, b.id, 2); }
  const e = r.bodies.find(b => b.key === 'earth'); if (e && !e.gone && e.to) {
    if (e.to.bound && e.from.bound && Math.abs(e.to.period / e.from.period - 1) > .004) say(`Earth’s year is now ${dur(e.to.period)}`, null, e.id, 1); const c0 = Math.round(e.T0 - 273.15), c1 = Math.round(e.T1 - 273.15); if (Math.abs(c1 - c0) >= 3) say(`Earth’s average temperature went from ${c0} °C to ${c1} °C`.replace(/-/g, '−'), null, e.id, 1); if (Math.abs(e.spin1 / e.spin0 - 1) > .02) say(`Earth’s day is now ${fmt(Math.abs(e.spin1) * 24)} hours`, null, e.id, 1); }
  for (const b of planets) if (!b.gone && b.freed === null && b.key !== 'earth' && b.to?.bound && b.from.bound && b.to.p === b.from.p) { const q = b.to.a / b.from.a; if (Math.abs(q - 1) > .08) say(`${b.name} moved ${q > 1 ? 'outward' : 'inward'}: its year went from ${dur(b.from.period)} to ${dur(b.to.period)}`, null, b.id, 2); else if (b.to.e - b.from.e > .08) say(`${b.name} now has a more stretched orbit`, null, b.id, 3); }
  if (r.made) say(`${r.made} new fragment${r.made > 1 ? 's' : ''} of debris`, null, null, 3); L.sort((a, b) => a.rank - b.rank || a.t - b.t); const left = planets.filter(b => !b.gone && b.freed === null && b.to?.bound).length;
  return { lines: L.slice(0, 14), more: Math.max(0, L.length - 14), sum: !L.length ? `Nothing important changed in ${fmt(T, 4)} years.` : `${left} of ${planets.length} planets are still in orbit.` };
}
function runForecast(state, sizes, T, onP) {
  let kill; const p = new Promise((ok, bad) => {
    const local = () => { const f = Forecast.start(state, sizes, T); let on = true; kill = () => { on = false; }; const go = () => { if (!on) return; try { const p = Forecast.step(f, 20); onP(p); if (p >= 1) ok(Forecast.finish(f)); else setTimeout(go); } catch (e) { bad(e); } }; go(); };
    try {
      const src = ['physics', 'data', 'forecast'].map(i => document.getElementById(i).textContent).join('\n') + '\nonmessage=e=>{const{s,z,T}=e.data,f=Forecast.start(s,z,T);let p;while((p=Forecast.step(f,150))<1)postMessage({p});postMessage({r:Forecast.finish(f)});};', u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(u); let heard = false;
      kill = () => { w.terminate(); URL.revokeObjectURL(u); }; w.onmessage = e => { heard = true; if (e.data.r) { kill(); ok(e.data.r); } else onP(e.data.p); }; w.onerror = e => { e.preventDefault(); kill(); if (heard) bad(new Error(e.message)); else local(); }; w.postMessage({ s: state, z: sizes, T });
    } catch { local(); }
  }); return { p, stop: () => kill?.() };
}
async function jump(years) {
  Count.event('Jump ahead', years + ' years');
  if (job || intro.on) return; if (S.slow) endSlow(); const was = S.play; S.play = false; S.dir = 1; syncPlay(); flush(); if (!world.ok) world.prepare(); const P = world.P, state = world.save(), stamp = world.t, edits = S.edits;
  const bar = el('div', 'bar'), i = el('i'); bar.append(i); let stopped = false; const text = el('p', 'sub', 'Calculating every orbit, moon and collision.');
  card(`Jumping ${fmt(years, 4)} years ahead`, [text, bar], [['Cancel', () => closeCard()]], () => { stopped = true; job?.stop(); job = null; S.play = was; syncPlay(); });
  job = runForecast(state, [P.nA - P.nPool, P.N - P.nA, P.nPool], years, p => { i.style.width = p * 100 + '%'; }); let r; try { r = await job.p; } catch (e) { console.error(e); if (!stopped) { cardEnd = null; closeCard(); toast('The jump failed. Your system has not changed.', 4000); S.play = was; syncPlay(); } job = null; return; }
  job = null; if (stopped) return; if (world.t !== stamp || S.edits !== edits) { cardEnd = null; closeCard(); return toast('The system changed during the jump, so the result was dropped.', 4000); }
  cardEnd = null; pushUndo(); hist.cut(); hist.push('edit'); for (const q of r.snaps) if (q.t > stamp + 1e-9) hist.list.push({ t: q.t, s: q.s, tag: q.tag }); restore(r.snaps[r.snaps.length - 1].s); hist.last = world.steps; hist.every = Math.max(64, hist.every); hist.end = r.t1; S.acc = 0;
  const out = tell(r); for (const l of [...out.lines].reverse()) { hist.ev.push({ t: l.t, text: l.text }); logAt(l); } marksDirty = true; stage.clearFx(); settle(); recentre(); panel(true); showReport(r, out, years); return out;
}
function logAt(l) { const b = $('log'); b.querySelector('.empty')?.remove(); const q = el('button', 'lg'); q.append(el('span', '', l.text), el('time', '', Data.dateOf(l.t).text)); q.onclick = () => visit(l); b.prepend(q); while (b.children.length > 80) b.lastChild.remove(); }
function visit(l) { const [a, b] = hist.range(); if (l.t < a - 1e-6 || l.t > b + 1e-6) return toast('That moment is no longer on the timeline.'); scrub(l.t); if (l.id && world.idx(l.id) >= 0) focus(l.id); else recentre(); }
function showReport(r, out, years) {
  const ul = el('div', 'rl'); for (const l of out.lines) { const b = el('button', 'lg'); b.append(el('span', '', l.text), el('time', '', Data.dateOf(l.t).text)); b.onclick = () => visit(l); ul.append(b); } if (out.more) ul.append(el('p', 'sub', `And ${out.more} smaller changes.`));
  const near = r.snaps.some(q => q.tag === 'event') || r.bodies.some(b => b.freed !== null); card(`${fmt(years, 4)} years later`, [el('p', 'verdict', out.sum), ul, ...(near ? [el('p', 'note', 'After close encounters, tiny differences grow. Treat this as one possible future.')] : [])], [['100 more years', () => jump(100)], ['Continue from here', () => { closeCard(); scrub(hist.range()[1]); S.play = true; syncPlay(); }, true]]);
}

/* ---------- Side-by-side view ---------- */
const twin = { w: null, t0: 0, lab: [], X: new Float64Array(world.X.length), V: new Float64Array(world.V.length), par: [], sat: [] };
function setSplit(on) { if (intro.on || on === !!stage.split) return; document.body.classList.toggle('split', on); stage.setSplit(on); for (const q of ['lib', 'logp']) $(q).querySelector('.ph').setAttribute('aria-expanded', !on); if (on) { Count.event('Side by side'); startTwin(); } else { twin.w = null; twin.lab = []; } toast(on ? 'The original is on one side. Your version is on the other.' : 'Side-by-side view is off'); }
function startTwin() { const w = twin.w = new World(new Particles(1100, 500, 60)); twin.t0 = hist.list[0].t; Data.solarSystem(w, twin.t0); w.prepare(); twin.snaps = [{ t: w.t, s: w.save() }]; twin.gap = 256; twin.last = w.steps; twin.prev = w.t; twin.at = -1e9; stage.use(stage.twin); stage.buildParticles(w.P); stage.use(stage.main); }
function stepTwin() {
  const w = twin.w; if (!w || hist.list[0].t !== twin.t0) return startTwin(); const to = world.t + S.dir * S.acc; if (to < w.t - .3) { let q = twin.snaps[0]; for (const s of twin.snaps) if (s.t <= to) q = s; w.load(q.s); twin.last = w.steps; } while (w.t > to + 1e-12) { w.collide = false; w.step(-1); w.collide = true; }
  const end = performance.now() + 8; let n = 0; while (w.t + BASE <= to + 1e-12) { w.step(1); if (w.t > twin.snaps[twin.snaps.length - 1].t && w.steps - twin.last >= twin.gap) { twin.last = w.steps; twin.snaps.push({ t: w.t, s: w.save() }); if (twin.snaps.length > 60) { twin.snaps = twin.snaps.filter((_, i) => i % 2 === 0); twin.gap *= 2; } } if ((++n & 7) === 0 && performance.now() > end) break; }
  twin.behind = to - w.t > .3;
}
function drawTwin(dt) {
  const w = twin.w; if (!w) return; const tau = clamp(world.t + S.dir * S.acc - w.t, 0, BASE); w.peek(tau, twin.X, twin.V); if (stage.clock - twin.at > .4 || stage.clock < twin.at) { twin.at = stage.clock; twin.par = w.parents(); const h = w.hills(); twin.sat = twin.par.map((p, i) => w.isSat(i, p, h)); }
  const fi = cam.follow ? world.idx(cam.follow) : -1, key = fi >= 0 ? world.meta[fi].key : null, F = key && dispOf(cam.follow), e = [...stage.cam.matrixWorld.elements], cp = [...stage.camPos], clock = stage.clock, time = stage.time;
  stage.use(stage.twin); stage.simT = w.t + tau; stage.layout(w, twin.X); const k = key ? w.key(key) : -1, pos = k >= 0 && F ? cp.map((q, j) => q - F[j] + stage.D[k * 3 + j]) : cp; stage.setCamera(pos, [-e[8], -e[9], -e[10]], [e[4], e[5], e[6]]);
  const ds = stage.simT - twin.prev; twin.prev = stage.simT; stage.update(w, twin.X, twin.V, Math.abs(ds) < 60 ? ds : 0, dt, { ambient: .012, heat: i => w.meta[i].key === 'io' ? 1.84 : 0, host: i => twin.sat[i] ? twin.par[i] : -1 });
  if (S.ov.trails) for (const g of ghost.l) { const c = colOf(w.meta[w.key(g.k)]); for (let j = 0; j < 128; j++) stage.line(...g.pts[j], ...g.pts[j + 1], c, .34, .34, 1); }
  stage.grid.visible = false; for (const m of stage.hz) m.visible = false; for (const m of stage.hill) m.visible = false; stage.render(1);
  twin.lab = []; if (S.ov.labels && !cam.surf) for (let i = 0; i < w.n; i++) { if (twin.sat[i] && (stage.views.get(w.meta[twin.par[i]]?.id)?.pix || 0) < 13) continue; const p = stage.project([stage.D[i * 3], stage.D[i * 3 + 1], stage.D[i * 3 + 2]]); if (!p) continue; const x = p.x - stage.ox, y = p.y - stage.oy, r = stage.Rd[i] * p.px; if (x < 0 || y < 0 || x > stage.w - 30 || y > stage.h || r > stage.h * .32) continue; twin.lab.push([w.meta[i].name, x + Math.max(r * .72, 5) + 5, y + Math.max(r * .72, 4) - 3, twin.sat[i]]); }
  stage.use(stage.main); stage.clock = clock; stage.time = time; stage.setCamera(cp, [-e[8], -e[9], -e[10]], [e[4], e[5], e[6]]);
}
function twinLabels(put) { const b = []; for (const [n, x, y, s] of twin.lab) { const w = n.length * 6.4 + 6; if (b.some(q => x < q[0] + q[2] && x + w > q[0] && Math.abs(y - q[1]) < 14)) continue; b.push([x, y, w]); put('t' + n, n, x, y, 'lb' + (s ? ' sm' : '')); } const top = innerWidth < 540 ? 100 : 60; put('tO', twin.behind ? 'Original (catching up)' : 'Original', stage.w / 2 - 25, top, 'lb hd'); put('tY', 'Your version', stage.ox + stage.w / 2 - 32, stage.oy + (stage.oy ? 10 : top), 'lb hd'); }

/* ---------- Gravitational waves ---------- */
function waves() {
  const g = stage.gw; if (g && g.t0 >= 0 && stage.clock - g.t0 < 9) return; stage.gw = null; let best = .012; const c = []; for (let i = 0; i < world.n; i++) if (world.rank[i] >= 2) c.push(i);
  for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) { const i = c[a], j = c[b], d = Math.hypot(...[0, 1, 2].map(k => pk.X[i * 3 + k] - pk.X[j * 3 + k])), q = (world.R[i] + world.R[j]) / d; if (q > best) { best = q; const f = world.M[j] / (world.M[i] + world.M[j]); stage.gw = { pos: [0, 1, 2].map(k => stage.D[i * 3 + k] * (1 - f) + stage.D[j * 3 + k] * f), amp: Math.min(q * .045, .009), t0: -1 }; } }
}

/* ---------- More scenarios ---------- */
const clearAll = () => { while (world.n) world.removeAt(world.n - 1); world.P.kind.fill(0); world.P.version++; };
SC.push(
  ['The Sun grows old', 'Eight billion years in under a minute: red giant, then white dwarf.', () => { world.startAge(world.key('sun'), 1 / 60); }, { d: 6.5, r: 1.4, p: .5 }],
  ['The Sun explodes', 'A Sun 18 times heavier dies as a supernova.', () => { const i = world.key('sun'), k = Math.sqrt(18), v0 = [...world.V.subarray(i * 3, i * 3 + 3)]; for (let h = 0; h < world.n; h++) if (h !== i && !sat[h]) { const f = family(h), m = f.reduce((q, c) => q + world.M[c], 0); for (let q = 0; q < 3; q++) { const u = (f.reduce((z, c) => z + world.M[c] * world.V[c * 3 + q], 0) / m - v0[q]) * (k - 1); for (const c of f) world.V[c * 3 + q] += u; } } world.M[i] = 18; world.R[i] = 6 * Data.RSUN; Object.assign(world.meta[i], { T: 24000, color: '#9fc0ff' }); world.startAge(i, 1 / 26); world.meta[i].evo.u = .46; }, { d: 24, r: 1.1, p: .4 }],
  ['Two black holes merge', 'They spiral in, then shake space itself.', () => { clearAll(); const M = 1e6, d = .72, v = Math.sqrt(G * 2 * M / d * (1 + 6 * G * 2 * M / (Physics.C ** 2 * d))) / 2; for (const s of [1, -1]) add({ kind: 'bh', color: '#ffb36b', name: s > 0 ? 'Black hole A' : 'Black hole B', spin: 1 }, [s * d / 2, 0, 0], [0, 0, s * v], M, Data.bhR(M)); }, { d: 2.6, r: 1 / 730, p: .34 }],
  ['Tides push the Moon away', 'Tides are a billion times stronger, so billions of years pass quickly.', () => { world.extra.tide = 1e9; }, { f: 'earth', d: .46, r: .22 }],
  ['Europa melts', 'Europa moves close to Jupiter on a stretched orbit. Tides knead it until it glows.', () => { const j = world.key('jupiter'), i = world.key('europa'), s = Physics.orbitState(3.1e5 * KM, .16, .02, 0, 0, 2, G * (world.M[i] + world.M[j])); for (let k = 0; k < 3; k++) { world.X[i * 3 + k] = world.X[j * 3 + k] + s.x[k]; world.V[i * 3 + k] = world.V[j * 3 + k] + s.v[k]; } }, { f: 'europa', d: .035, r: .12 / 365.25 }],
);

/* ---------- Challenges ---------- */
const K = k => world.key(k), sun = () => K('sun'), bound = k => { const i = K(k), s = sun(); if (i < 0 || s < 0) return false; const o = world.orbit(i, s); return o.bound && o.apo < 400; }, newStars = () => world.meta.filter(m => m.kind === 'star' && !m.key).length, earthC = () => world.extra.earthT - 273.15, okEarth = () => K('earth') >= 0 && earthC() > 0 && earthC() < 35;
const done = () => { let l; try { l = JSON.parse(localStorage.getItem('orrery.solved') || '[]'); } catch { l = []; } return new Set(l); };
const CH = [
  { k: 'neptune', n: 'Eject Neptune with one star', goal: 'Throw Neptune out of the solar system. Add one star at most, and do not change Neptune.', hint: 'A star that passes close to Neptune works best. Use Launch mode.', hold: 3, check: () => newStars() > 1 ? 'You used more than one star. Undo until one is left.' : S.touched.has('neptune') ? 'You changed Neptune. Undo does not clear this, so start again.' : K('neptune') < 0 ? 'Neptune was destroyed, not ejected. Undo and try again.' : sun() >= 0 && !world.orbit(K('neptune'), sun()).bound },
  { k: 'suns', n: 'Keep Earth habitable with two Suns', goal: 'Add a star of at least half a Sun, within 30 AU of the Sun. Keep Earth between 0 and 35 °C for 30 years.', hint: 'Far away and slow is safer than close and fast.', hold: 30, check: () => { const s = sun(), i = world.meta.findIndex((m, q) => m.kind === 'star' && !m.key && world.M[q] >= .5); return s >= 0 && i >= 0 && Math.hypot(...world.pairState(s, i).x) < 30 && okEarth() && bound('earth'); } },
  { k: 'mars', n: 'Give Mars an Earth year', goal: 'Make Mars circle the Sun in 360 to 370 days. Keep both Earth and Mars in orbit for 10 years.', hint: 'The two will share a road. Put Mars on the far side of the Sun.', hold: 10, check: () => { if (!bound('earth') || !bound('mars')) return false; const d = world.orbit(K('mars'), sun()).period * 365.25; return d > 360 && d < 370; } },
  { k: 'thaw', n: 'Thaw Mars', goal: 'Warm the surface of Mars above 0 °C and hold it for 20 years. Keep Earth habitable.', hint: 'A small star near Mars, a shorter orbit or a stronger greenhouse can all work.', hold: 20, check: () => K('mars') >= 0 && temp(K('mars')).surf > 273.15 && okEarth() },
  { k: 'venus', n: 'Give Venus a moon', goal: 'Put a moon in orbit around Venus and keep it there for 5 years.', hint: 'Go to Venus, zoom in close and place a moon in Orbit mode.', hold: 5, check: () => { const v = K('venus'); return v >= 0 && world.meta.some((m, i) => i !== v && sat[i] && par[i] === v && m.kind !== 'fragment'); } },
  { k: 'freeze', n: 'Freeze Earth without touching it', goal: 'Bring Earth below −45 °C. Do not change or remove Earth or the Sun.', hint: 'Something heavy can pull Earth away from the light.', hold: 1, check: () => S.touched.has('earth') || S.touched.has('sun') ? 'You changed Earth or the Sun. Start again.' : sun() < 0 ? 'The Sun is gone. Start again.' : K('earth') >= 0 && earthC() < -45 },
];
let task = null;
function challenge(c) {
  if (task?.c !== c) Count.event('Challenge started', c.n);
  closeCard(); if (tour.on) tour.end(); reset(); S.touched.clear(); S.edits = 0; task = { c, since: null, w: el('p', 'chs', 'Not there yet.') }; showTask(); if (mobile()) tab(null);
}
function showTask(hint) { const c = task.c; card(c.n, [el('p', '', c.goal), ...(hint ? [el('p', 'note', c.hint)] : []), task.w], [...(hint ? [] : [['Hint', () => showTask(true)]]), ['Start again', () => challenge(c)]], () => { task = null; }); }
function checkTask() {
  const c = task.c, r = c.check(); if (r !== true) { task.since = null; const t = typeof r === 'string' ? r : 'Not there yet.'; if (task.w.textContent !== t) task.w.textContent = t; return; } if (task.since === null || world.t < task.since) task.since = world.t; const h = world.t - task.since;
  if (h < c.hold) { task.w.textContent = `Yes. Hold it for ${fmt(Math.ceil(c.hold - h))} more year${Math.ceil(c.hold - h) === 1 ? '' : 's'}.`; return; }
  const d = done(); d.add(c.k); Count.event('Challenge solved', c.n); try { localStorage.setItem('orrery.solved', JSON.stringify([...d])); } catch { } task = null; cardEnd = null; const next = CH.find(q => !d.has(q.k)); card('Solved', [el('p', 'verdict', c.n), el('p', 'sub', `You used ${S.edits} change${S.edits === 1 ? '' : 's'}. ${d.size} of ${CH.length} challenges solved.`)], [['Keep playing', closeCard], ...(next ? [['Next challenge', () => challenge(next), true]] : [])]);
}

/* ---------- Guided tours ---------- */
const go = (k, d, r) => { const i = K(k); if (i >= 0) focus(world.meta[i].id, d); if (r) setRate(r); S.sel = null; panel(true); }, wide = (d, p) => { cam.surf = null; cam.tgt = curTgt(); cam.follow = null; cam.off = cam.tgt.slice(); cam.tgt = [0, 0, 0]; cam.gd = d; cam.gp = p; }, byName = n => SC.find(s => s[0] === n), isA = k => world.meta.some(m => m.kind === k);
const TOURS = [
  ['Does Jupiter protect us?', 'The giant planet is a shield, and sometimes a sling.', [
    ['Jupiter weighs more than twice as much as all the other planets together.', 9, () => { reset(); go('jupiter', null, .5 / 365.25); }],
    ['Every heavy body bends the paths of others. In this picture, a deeper well means a stronger pull. After the Sun, Jupiter’s well is the deepest.', 11, () => { S.ov.grid = true; wide(19, .5); setRate(.25); }],
    ['In July 1994, pieces of comet Shoemaker–Levy 9 hit Jupiter. Here is a larger comet on the same kind of path.', 15, () => { S.ov.grid = false; const j = K('jupiter'), p = at('jupiter', 'X'), v = at('jupiter', 'V'), u = Data.norm([.6, .25, .75]), q = .02; edit(() => add({ kind: 'comet', surf: 'asteroid', name: 'Comet', color: '#bfe6ee', albedo: .05, spin: .5, dust: [.75, .85, .9] }, p.map((z, k) => z + u[k] * q), v.map((z, k) => z - u[k] * Math.sqrt(2 * G * world.M[j] / q) * .8), 3e-6 * MEARTH, 900 * KM)); go('jupiter', .75, .35 / 365.25); }],
    ['So Jupiter does take some hits for us. It also throws many comets out of the solar system for good.', 10, () => { wide(16, .7); setRate(.4); }],
    ['But its pull also bends some asteroids and comets inward, toward Earth. Computer studies disagree on whether Jupiter helps or harms us overall.', 12, () => { wide(6.5, .55); setRate(.2); }],
    ['Try it. Remove Jupiter, then use “Jump ahead” to see what happens to the others.', 9, () => { go('jupiter', 1, 1 / 365.25); S.sel = world.meta[K('jupiter')]?.id; panel(true); }]]],
  ['How the Sun will die', 'From today to white dwarf, billions of years from now.', [
    ['The Sun is about 4.6 billion years old. It turns hydrogen into helium and is close to halfway through its life.', 10, () => { reset(); go('sun', 1.3, 2 / 365.25); }],
    ['Now time runs fast. Each second is more than a hundred million years for the Sun. It slowly grows brighter, and Earth’s oceans boil long before the end.', 13, () => { edit(() => world.startAge(sun(), 1 / 60)); wide(4.6, .45); setRate(1.15); }],
    ['The core runs out of hydrogen. The Sun swells into a red giant and swallows Mercury and Venus.', 9, () => { wide(6.5, .5); setRate(.9); }, () => K('venus') < 0 || !isA('star')],
    ['Will Earth survive? Nobody knows for sure. The Sun loses mass, so Earth drifts outward, but only just fast enough in this simulation.', 11, () => { wide(6.5, .7); setRate(.8); }, () => isA('wd')],
    ['The outer layers float away as a glowing cloud. What remains is a white dwarf: about half the Sun’s mass, packed into a ball the size of Earth.', 14, () => { wide(5, .35); setRate(.05); }],
    ['It has no fuel left. It will cool and fade for longer than the universe has existed so far.', 10, () => { go('sun', 1.1, .02); }]]],
  ['Meet a black hole', 'What it does, and what it does not do.', [
    ['The Sun has just become a black hole of the same mass. Nothing was sucked in. The orbits stay the same, because gravity depends on mass and distance.', 13, () => scenario(byName('Swap the Sun for a black hole'))],
    ['Up close, light bends around it. You can see the sky behind it twice. Nothing that crosses the dark edge comes back.', 13, () => { const i = world.meta.find(m => m.kind === 'bh'); if (i) focus(i.id); S.sel = null; setRate(.5 / 365.25); }],
    ['Now two black holes of a million Suns each. As they circle, they lose energy to ripples in space, called gravitational waves.', 11, () => scenario(byName('Two black holes merge'))],
    ['They spiral closer and faster. Detectors on Earth first measured waves from a merger like this in September 2015.', 9, () => { }, () => world.n < 2],
    ['They are one. Part of their mass left as pure energy: here, about 95 thousand Suns.', 11, () => { }]]],
];
const tour = {
  on: null, i: 0, t: 0, voice: false,
  start(T) { Count.event('Tour started', T[0]); closeCard(); if (task) task = null; if (S.slow) endSlow(); this.on = T; this.i = -1; this.keep = { ...S.ov }; if (mobile()) tab(null); this.next(); },
  next() { const s = this.on[2][++this.i]; if (!s) return this.end(); this.t = 0; s[2](); S.play = true; syncPlay(); caption(); this.show(s); },
  show(s) { const bar = el('div', 'bar'); this.bar = el('i'); bar.append(this.bar); const last = this.i === this.on[2].length - 1; card(this.on[0], [el('p', 'say', s[0]), bar], [[this.voice ? 'Voice off' : 'Read aloud', () => { this.voice = !this.voice; this.show(s); }], [last ? 'Finish' : 'Next', () => { if (!last) return this.next(); Count.event('Tour finished', this.on[0]); closeCard(); }, true]], () => this.end()); this.speak(s[0]); },
  speak(t) { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); if (this.voice) { const u = new SpeechSynthesisUtterance(t.replace(/[“”]/g, '')); u.lang = 'en-GB'; u.rate = .98; speechSynthesis.speak(u); } },
  step(dt) { const s = this.on[2][this.i]; this.t += dt; const ready = !s[3] || s[3]() || this.t > 60, talk = this.voice && 'speechSynthesis' in window && speechSynthesis.speaking; this.bar.style.width = Math.min(this.t / s[1], 1) * 100 + '%'; if (this.t >= s[1] && ready && !talk && this.i < this.on[2].length - 1) this.next(); },
  end() { if (!this.on) return; this.on = null; Object.assign(S.ov, this.keep); if ('speechSynthesis' in window) speechSynthesis.cancel(); if (!$('card').hidden) { cardEnd = null; closeCard(); } },
};

/* ---------- Video ---------- */
const rec = { on: null };
function record() {
  const b = $('pvid'); if (rec.on) { rec.on.stop(); return; } if (!cv.captureStream || !window.MediaRecorder) return toast('This browser cannot record video.', 4000);
  const type = ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), stream = cv.captureStream(60); if (sound.on && sound.c) { const d = sound.c.createMediaStreamDestination(); sound.o.connect(d); stream.addTrack(d.stream.getAudioTracks()[0]); }
  let r; try { r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 18e6 }); } catch { return toast('This browser cannot record video.', 4000); } const parts = [], t0 = performance.now(); rec.on = r; Count.event('Video'); document.body.classList.add('rec'); r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const tick = setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); b.textContent = `Stop (${s} s)`; if (s >= 60 && rec.on) r.stop(); }, 250); b.textContent = 'Stop (0 s)';
  r.onstop = () => { clearInterval(tick); rec.on = null; document.body.classList.remove('rec'); b.textContent = 'Record video'; stream.getTracks().forEach(t => t.stop()); const blob = new Blob(parts, { type: r.mimeType }); rec.last = { size: blob.size, type: blob.type }; if (!blob.size) return toast('The recording is empty. Please try again.', 4000); const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'orrery-' + Data.dateOf(world.t).text.replace(/ /g, '-').toLowerCase() + (blob.type.includes('mp4') ? '.mp4' : '.webm'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Video saved'); }; r.start(500);
}
$('pvid').onclick = record;

/* ---------- Menus and per-tick checks ---------- */
menu($('mJump'), p => { for (const y of [10, 100, 1000]) mi(p, `${fmt(y, 4)} years`, y === 100 ? 'Then read a report of what happened.' : y === 1000 ? 'Takes up to a minute.' : '', () => jump(y)); });
if (Count.on) $('privacy').hidden = false;
menu($('mExp'), p => { p.append(el('p', 'mh', 'Guided tours')); for (const T of TOURS) mi(p, T[0], T[1], () => tour.start(T)); p.append(el('p', 'mh', 'Challenges')); const d = done(); for (const c of CH) mi(p, c.n, d.has(c.k) ? 'Solved' : '', () => challenge(c)); });
function features() { if (task) checkTask(); }
window.Orrery = { S, cam, world, stage, hist, scenario, SC, focus, select, remove, undo, redo, place, scrub, setRate, reset, pack, unpack, surface, edit, intro, advance, duplicate, autoOrbit, jump, setSplit, twin, challenge, CH, tour, TOURS, record, rec, ageStar, relations, features, temp, heat, get par() { return par; }, get task() { return task; } };
