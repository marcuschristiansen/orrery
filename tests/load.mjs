import { readFileSync } from 'node:fs';

const html = readFileSync(process.env.ORRERY_HTML || new URL('../index.html', import.meta.url), 'utf8');
const grab = id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
export const { Physics, Data, Forecast, Sky } = new Function(grab('physics') + grab('data') + grab('sky') + grab('forecast') + ';return {Physics,Data,Forecast,Sky}')();
export const { World, Particles, G, KM, MEARTH, BASE } = Physics;
export const fresh = p => Data.solarSystem(new World(p || null), 26.97);
export const run = (w, T) => { const n = Math.round(T / BASE); for (let i = 0; i < n; i++) w.step(1); };
export const rel = (w, a, b) => w.pairState(w.key(a), w.key(b));

export const starData = html.match(/<script type="text\/plain" id="stars">\s*([\s\S]*?)\s*<\/script>/)[1];
