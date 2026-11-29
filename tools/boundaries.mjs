// Builds site/boundaries.json from Fairfax County GIS (precincts, supervisor districts) and Census TIGERweb (counties).
// Inputs: precincts.geojson, districts.geojson, counties.geojson (see README for the queries).
import fs from 'fs'; import polylabel from 'polylabel';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const signed = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return a; };
const wind = (r, cw) => ((signed(r) > 0) === cw ? r : [...r].reverse());
const ringArea = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); };
const labelPoint = (g) => { const best = polys(g).sort((a, b) => ringArea(b[0]) - ringArea(a[0]))[0]; return polylabel(best, 0.0005).map((v) => +v.toFixed(5)); };
const title = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bMc(\w)/g, (m, c) => 'Mc' + c.toUpperCase());
const round = (g) => JSON.parse(JSON.stringify(g, (k, v) => (typeof v === 'number' ? +v.toFixed(5) : v)));

const KEEP = new Set(['Fairfax County', 'Fairfax city', 'Falls Church city', 'Arlington County', 'Alexandria city', 'Loudoun County', 'Prince William County',
  'Manassas city', 'Manassas Park city', 'Montgomery County', "Prince George's County", 'District of Columbia', 'Charles County', 'Fauquier County', 'Stafford County']);
const counties = read('counties.geojson').features.filter((f) => KEEP.has(f.properties.NAME))
  .map((f) => ({ type: 'Feature', properties: { name: f.properties.NAME.replace(/ city$/, ' (city)'), fairfax: f.properties.NAME === 'Fairfax County' }, geometry: round(f.geometry) }));
const fx = counties.find((f) => f.properties.fairfax);
// Mask: a big rectangle with Fairfax County's outer edge cut out, to dim everything outside the county.
const outer = [[-80, 37], [-75, 37], [-75, 40.5], [-80, 40.5], [-80, 37]];
const mask = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [wind(outer, false), ...polys(fx.geometry).map((p) => wind(p[0], true))] } };

const districts = read('districts.geojson').features.map((f) => ({ type: 'Feature',
  properties: { name: title(f.properties.DISTRICT), supervisor: f.properties.NAME || '' }, geometry: round(f.geometry) }));
const precincts = read('precincts.geojson').features.map((f) => { const p = f.properties; return { type: 'Feature',
  properties: { id: String(p.PREC_IDENT), name: title(p.PREC_NAME), district: p.DISTRICT || '', place: p.POLLING_PLACE || '', address: [p.ADDRESS, p.CITY, p.ZIP && 'VA ' + p.ZIP].filter(Boolean).join(', ') }, geometry: round(f.geometry) }; });

const labels = (fc, kind) => fc.map((f) => ({ type: 'Feature', properties: { ...f.properties, kind }, geometry: { type: 'Point', coordinates: labelPoint(f.geometry) } }));
const out = {
  source: { precincts: 'Fairfax County GIS, Voting Precincts', districts: 'Fairfax County GIS, Supervisor Districts', counties: 'US Census Bureau TIGERweb', fetched: new Date().toISOString().slice(0, 10) },
  counties: { type: 'FeatureCollection', features: counties },
  countyLabels: { type: 'FeatureCollection', features: labels(counties.filter((f) => !f.properties.fairfax), 'county') },
  mask: { type: 'FeatureCollection', features: [mask] },
  districts: { type: 'FeatureCollection', features: districts },
  districtLabels: { type: 'FeatureCollection', features: labels(districts, 'district') },
  precincts: { type: 'FeatureCollection', features: precincts },
  precinctLabels: { type: 'FeatureCollection', features: labels(precincts, 'precinct') },
};
fs.writeFileSync('site/boundaries.json', JSON.stringify(out));
console.log(counties.length, 'counties', districts.length, 'districts', precincts.length, 'precincts', (fs.statSync('site/boundaries.json').size / 1e6).toFixed(2) + 'MB', districts.map((d) => d.properties.name).join(', '));
