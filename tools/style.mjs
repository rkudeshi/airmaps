import { layers, namedFlavor } from '@protomaps/basemaps';
import fs from 'fs';
const out={};
for (const fl of ['light','dark']) out[fl]=layers('protomaps', namedFlavor(fl), {lang:'en'}).filter(l=>l.id!=='pois');
fs.writeFileSync('out/basemap-layers.json', JSON.stringify(out));
console.log(out.light.length, JSON.stringify(out).length, [...new Set(JSON.stringify(out).match(/"Noto Sans [A-Za-z]+"/g))]);
