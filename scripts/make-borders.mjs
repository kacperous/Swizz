// Generuje public/borders.json – granice państw i linie brzegowe Europy (lat,lon) dla globusa 3D.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mesh } from 'topojson-client';

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
const inBox = ([lon, lat]) => lat > 30 && lat < 72 && lon > -25 && lon < 45;
const lines = (geom) => {
  const out = [];
  for (const line of geom.coordinates) {
    let cur = [];
    for (const p of line) {
      if (inBox(p)) cur.push(Math.round(p[1] * 100) / 100, Math.round(p[0] * 100) / 100);
      else if (cur.length) { if (cur.length > 2) out.push(cur); cur = []; }
    }
    if (cur.length > 2) out.push(cur);
  }
  return out;
};
const borders = lines(mesh(topo, topo.objects.countries, (a, b) => a !== b));
const coasts = lines(mesh(topo, topo.objects.countries, (a, b) => a === b));
writeFileSync(new URL('../public/borders.json', import.meta.url), JSON.stringify({ b: borders, c: coasts }));
console.log('borders', borders.length, 'coasts', coasts.length);
