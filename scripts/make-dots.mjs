// Generuje public/dots.json – punkty lądu na kuli (lat, lon) dla globusa 3D.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/land-50m.json'), 'utf8'));
const land = feature(topo, topo.objects.land);

const out = [];
const add = (lat, lon) => {
  if (geoContains(land, [lon, lat])) out.push(Math.round(lat * 100) / 100, Math.round(lon * 100) / 100);
};
// Cały świat – rzadziej
const STEP = 1.4;
for (let lat = -60; lat <= 80; lat += STEP) {
  const n = Math.max(1, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP));
  for (let i = 0; i < n; i++) {
    const lon = -180 + (i * 360) / n;
    if (lat > 33 && lat < 64 && lon > -12 && lon < 40) continue; // Europa osobno
    add(lat, lon);
  }
}
// Europa – gęściej
const E = 0.42;
for (let lat = 33; lat < 64; lat += E) {
  const s = E / Math.cos((lat * Math.PI) / 180);
  for (let lon = -12; lon < 40; lon += s) add(lat, lon);
}
writeFileSync(new URL('../public/dots.json', import.meta.url), JSON.stringify(out));
console.log('dots:', out.length / 2);
