import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const src = f => readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), b64 = f => readFileSync(new URL('./src/' + f, import.meta.url)).toString('base64');
const vendor = { three: 'three.module.min.js', 'orrery/pass': 'Pass.js', 'orrery/bloom': 'UnrealBloomPass.js', 'orrery/copy': 'CopyShader.js', 'orrery/lum': 'LuminosityHighPassShader.js' };
const local = { './Pass.js': 'orrery/pass', '../shaders/CopyShader.js': 'orrery/copy', '../shaders/LuminosityHighPassShader.js': 'orrery/lum' };
const module = f => 'data:text/javascript;base64,' + Buffer.from(src('vendor/' + f).replace(/from '(\.[^']+)'/g, (_, p) => { if (!local[p]) throw new Error('Unmapped import ' + p); return `from '${local[p]}'`; })).toString('base64');
const maps = Object.fromEntries(readdirSync(new URL('./src/maps/', import.meta.url)).filter(f => f.endsWith('.webp')).map(f => [f.slice(0, -5), 'data:image/webp;base64,' + b64('maps/' + f)]));
const tag = (id, body, type = '') => `<script${type && ` type="${type}"`} id="${id}">\n${body}\n</script>\n`;
const html = src('head.html').replace('/*FONT*/', () => `@font-face{font-family:Geist;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${b64('vendor/geist.woff2')}) format("woff2")}`)
  + tag('physics', src('physics.js')) + tag('data', src('data.js')) + tag('sky', src('sky.js')) + tag('count', src('count.js')) + tag('forecast', src('forecast.js')) + tag('shaders', src('shaders.js')) + tag('earthmap', src('earthmap.js'))
  + tag('stars', b64('stars/bright.bin'), 'text/plain') + '<!-- Star positions from d3-celestial.\n' + src('stars/LICENSE.txt') + '-->\n'
  + tag('maps', JSON.stringify(maps), 'application/json')
  + `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(Object.entries(vendor).map(([k, f]) => [k, module(f)])) })}</script>\n`
  + tag('stage', src('stage.js') + '\n' + src('skystage.js'), 'module') + tag('app', src('app.js') + '\n' + src('features.js') + '\n' + src('skyview.js') + '\nboot();', 'module') + '</body></html>\n';
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
