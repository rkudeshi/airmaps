// Writes site/basemap-layers.json: a soft gray street map (light + dark) from Protomaps' flavors.
// Colors are desaturated so pins and boundaries carry the color; highways and major roads stay visible.
import fs from 'fs'; import { layers, namedFlavor } from '@protomaps/basemaps';
function hex2hsl(h) { const n = parseInt(h.slice(1, 7), 16); let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let s = 0, hh = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; }
  return [hh, s, l]; }
function hsl2hex([h, s, l]) { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
function soften(flavor, dark) {
  const out = { ...flavor };
  for (const [k, v] of Object.entries(flavor)) {
    if (typeof v !== 'string' || !/^#[0-9a-f]{6}/i.test(v)) continue;
    const [h, s, l] = hex2hsl(v);
    const keep = /water/.test(k) ? 0.35 : /park|wood|scrub/.test(k) ? 0.18 : 0.06;
    out[k] = hsl2hex([h, s * keep, l]);
  }
  if (!dark) Object.assign(out, { background: '#e9ebea', earth: '#eef0ef', water: '#cfdae1',
    highway: '#ffffff', highway_casing_early: '#b9bebc', highway_casing_late: '#b9bebc', major: '#ffffff', major_casing_early: '#cdd1cf', major_casing_late: '#cdd1cf',
    minor_a: '#f8f9f8', minor_b: '#f8f9f8', minor_casing: '#e2e5e3',
    park_a: '#e4e9e5', park_b: '#e4e9e5', wood_a: '#e4e9e5', wood_b: '#e4e9e5', scrub_a: '#e8ebe9', scrub_b: '#e8ebe9', golf_course_a: '#e4e9e5', golf_course_b: '#e4e9e5' });
  else Object.assign(out, { background: '#151918', earth: '#1b201e', water: '#1f2a30',
    highway: '#4a504e', highway_casing_early: '#1b201e', highway_casing_late: '#1b201e', major: '#3a403e', major_casing_early: '#1b201e', major_casing_late: '#1b201e',
    park_a: '#1e2523', park_b: '#1e2523', wood_a: '#1e2523', wood_b: '#1e2523', scrub_a: '#1d2321', scrub_b: '#1d2321' });
  return out;
}
const out = {};
for (const [name, base, dark] of [['light', 'light', false], ['dark', 'dark', true]])
  out[name] = layers('protomaps', soften(namedFlavor(base), dark), { lang: 'en' }).filter((l) => l.id !== 'pois' && !/^buildings/.test(l.id));
fs.writeFileSync(process.argv[2] || 'basemap-layers.json', JSON.stringify(out));
console.log(out.light.length, 'layers');
