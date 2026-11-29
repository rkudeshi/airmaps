// Downloads Protomaps tiles: z0-13 for Fairfax and neighbors, z14 for Fairfax County itself.
// Drops buildings and points of interest to keep the map light.
import { PMTiles } from 'pmtiles'; import fs from 'fs';
import { VectorTile } from '@mapbox/vector-tile'; import Pbf from 'pbf'; import vtpbf from 'vt-pbf';
const p = new PMTiles(process.env.PMTILES || 'https://build.protomaps.com/20261127.pmtiles');
const WIDE = [-77.85, 38.42, -76.85, 39.22], CORE = [-77.56, 38.58, -77.02, 39.08];
const DROP = new Set(['buildings', 'pois']);
const tx = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const ty = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
const jobs = [];
for (let z = 0; z <= 14; z++) { const [W, S, E, N] = z < 14 ? WIDE : CORE; for (let x = tx(W, z); x <= tx(E, z); x++) for (let y = ty(N, z); y <= ty(S, z); y++) jobs.push([z, x, y]); }
console.log('tiles', jobs.length);
fs.rmSync('raw2', { recursive: true, force: true }); fs.mkdirSync('raw2');
let i = 0, total = 0;
async function worker() { while (i < jobs.length) { const [z, x, y] = jobs[i++]; const r = await p.getZxy(z, x, y); if (!r) continue;
  const t = new VectorTile(new Pbf(new Uint8Array(r.data))); const layers = {}; for (const k of Object.keys(t.layers)) if (!DROP.has(k)) layers[k] = t.layers[k];
  const out = Buffer.from(vtpbf.fromVectorTileJs({ layers })); total += out.length; fs.writeFileSync(`raw2/${z}_${x}_${y}.pbf`, out); } }
await Promise.all(Array.from({ length: 12 }, worker));
console.log((total / 1e6).toFixed(1) + 'MB');
