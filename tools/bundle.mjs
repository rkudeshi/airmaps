// Packs raw2/*.pbf into tiles/<key>.bin: gzip of [u32 index length][JSON index {"z/x/y":[offset,len]}][tile bytes].
// key = "low" for z<9, "m_x_y" (z9 parent) for z9-11, else the z12 parent "x_y".
import fs from 'fs'; import zlib from 'zlib';
const [src = 'raw2', dst = 'site/tiles'] = process.argv.slice(2);
const groups = {};
for (const f of fs.readdirSync(src)) { const [z, x, y] = f.replace('.pbf', '').split('_').map(Number);
  const key = z < 9 ? "low" : z < 12 ? `m_${x >> (z - 9)}_${y >> (z - 9)}` : `${x >> (z - 12)}_${y >> (z - 12)}`; (groups[key] ??= []).push([`${z}/${x}/${y}`, fs.readFileSync(`${src}/${f}`)]); }
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true });
let tot = 0;
for (const [k, list] of Object.entries(groups)) { const idx = {}; let off = 0; for (const [id, b] of list) { idx[id] = [off, b.length]; off += b.length; }
  const j = Buffer.from(JSON.stringify(idx)); const head = Buffer.alloc(4); head.writeUInt32LE(j.length);
  const gz = zlib.gzipSync(Buffer.concat([head, j, ...list.map((l) => l[1])]), { level: 9 }); fs.writeFileSync(`${dst}/${k}.bin`, gz); tot += gz.length; }
const sizes = fs.readdirSync(dst).map((f) => fs.statSync(`${dst}/${f}`).size);
console.log(Object.keys(groups).length, 'bundles', (tot / 1e6).toFixed(1) + 'MB', 'largest', (Math.max(...sizes) / 1e6).toFixed(2) + 'MB');
