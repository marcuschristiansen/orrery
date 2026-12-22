/* Anonymous visit and event counts with GoatCounter. An empty SITE switches counting off. */
const Count = (() => {
const SITE = 'marcuschristiansen';
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const allowed = (site, w) => !!site && /^https?:$/.test(w.location.protocol) && !/^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0|\[)|\.localhost$/.test(w.location.hostname) && !w.navigator.webdriver && !w.navigator.globalPrivacyControl && w.navigator.doNotTrack !== '1' && w.self === w.top;
const from = w => { try { const o = new URL(w.document.referrer).origin; return o === w.location.origin ? '' : o; } catch { return ''; } };
function url(site, path, title, event, w) { const q = new URLSearchParams({ p: path, t: title }); if (event) q.set('e', 'true'); else if (from(w)) q.set('r', from(w)); q.set('s', w.screen.width); q.set('rnd', Math.random().toString(36).slice(2, 7)); return `https://${site}.goatcounter.com/count?${q}`; }
function make(site, w) {
  const on = allowed(site, w), send = u => { try { if (!w.navigator.sendBeacon?.(u)) new w.Image().src = u; } catch { } };
  return { on, site, visit() { if (on) send(url(site, '/orrery', 'Orrery', false, w)); }, event(group, name = '') { if (on) send(url(site, slug(group) + (name === '' ? '' : '/' + slug(name)), group + (name === '' ? '' : ': ' + name), true, w)); } };
}
return { make, SITE, ...(typeof window === 'undefined' ? {} : make(SITE, window)) };
})();
