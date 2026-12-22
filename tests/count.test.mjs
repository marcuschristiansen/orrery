import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const Count = new Function(readFileSync(new URL('../src/count.js', import.meta.url), 'utf8') + '\nreturn Count;')();
function page(href = 'https://example.github.io/orrery/?private=1#s=SECRETSTATE', o = {}) {
  const u = new URL(href), sent = [], w = { location: { protocol: u.protocol, hostname: u.hostname, origin: u.origin, href, hash: u.hash, search: u.search }, screen: { width: 1440 }, document: { referrer: 'https://news.example/story?user=42' }, navigator: { sendBeacon: x => sent.push(x), ...o } }; w.self = w; w.top = o.framed ? {} : w; return { w, sent };
}
test('A visit goes to the right site without the query, share link or full referrer', () => {
  const { w, sent } = page(); Count.make('demo', w).visit(); const u = new URL(sent[0]); assert.equal(u.origin + u.pathname, 'https://demo.goatcounter.com/count'); assert.equal(u.searchParams.get('p'), '/orrery'); assert.equal(u.searchParams.get('r'), 'https://news.example'); assert.ok(!/SECRETSTATE|private|user|42/.test(sent[0]));
});
test('An event is marked as an event and has a plain name', () => { const { w, sent } = page(); Count.make('demo', w).event('Scenario', 'Pulsar at Neptune’s orbit'); const q = new URL(sent[0]).searchParams; assert.equal(q.get('e'), 'true'); assert.equal(q.get('p'), 'scenario/pulsar-at-neptune-s-orbit'); assert.equal(q.get('r'), null); });
test('Nothing is sent without a site code, locally, in a frame, or after an opt-out', () => {
  for (const [site, href, o] of [['', undefined, {}], ['demo', 'http://localhost:8765/', {}], ['demo', 'http://127.0.0.1:8765/', {}], ['demo', 'http://192.168.1.4:8765/', {}], ['demo', 'file:///x/index.html', {}], ['demo', undefined, { doNotTrack: '1' }], ['demo', undefined, { globalPrivacyControl: true }], ['demo', undefined, { webdriver: true }], ['demo', undefined, { framed: true }]]) { const { w, sent } = page(href, o), c = Count.make(site, w); c.visit(); c.event('Photo'); assert.equal(sent.length, 0, `${site} ${href} ${JSON.stringify(o)}`); }
});
test('A blocked beacon never breaks the page', () => { const { w } = page(undefined, { sendBeacon() { throw new Error('blocked'); } }); assert.doesNotThrow(() => Count.make('demo', w).event('Photo')); });
