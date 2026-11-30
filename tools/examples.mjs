// Builds the example data the site shows before anyone connects Airtable:
//  - the real Fairfax County polling places for the November 2026 election (Fairfax County GIS, Polling_Places layer)
//  - estimated registered voters per precinct, from 2020 Census block population (TIGERweb), scaled to the county's registrant total
//  - a target number of election officers per precinct (6 to 12, about 2,500 in all), scaled by registered voters;
//    a polling place that serves two precincts staffs both, so its target is the sum
//  - 5,000 made-up poll workers (see section 3)
// It also adds voters / polling place / target to each precinct in boundaries.json.
//
// Usage: node tools/examples.mjs <dir with polling.geojson, blocks.json> [repo root]
import fs from 'fs'; import path from 'path';
const [dataDir = '.', root = '.'] = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const REGISTERED_TOTAL = 760000; // approx. Fairfax County registrants, late 2026; replace with the state's precinct counts when available
const TOTAL_OFFICERS = 2500, MIN_OFF = 6, MAX_OFF = 12;

// deterministic random numbers so rebuilding gives the same people
let seed = 20261103; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
const title = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\b(Ii|Iii|Iv|Ne|Nw|Se|Sw)\b/g, (m) => m.toUpperCase()).replace(/\bMc(\w)/g, (m, c) => 'Mc' + c.toUpperCase());

const boundsPath = path.join(root, 'boundaries.json');
const bounds = read(boundsPath);
const precincts = bounds.precincts.features;
const counties = bounds.counties.features;

// point in polygon (ray casting) over Polygon / MultiPolygon
function inRing(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j];
  if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
function inGeom(pt, g) { const ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return ps.some((p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h))); }
const bbox = (g) => { const ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; let b = [180, 90, -180, -90];
  for (const p of ps) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
for (const f of [...precincts, ...counties]) f._bb = bbox(f.geometry);
const hit = (pt, list) => list.find((f) => pt[0] >= f._bb[0] && pt[0] <= f._bb[2] && pt[1] >= f._bb[1] && pt[1] <= f._bb[3] && inGeom(pt, f.geometry));

// 1. estimated registered voters per precinct
const pop = new Map(precincts.map((f) => [f.properties.id, 0]));
for (const b of read(path.join(dataDir, 'blocks.json')).features) {
  const a = b.attributes; if (!a.POP100) continue;
  const p = hit([+a.INTPTLON, +a.INTPTLAT], precincts); if (p) pop.set(p.properties.id, pop.get(p.properties.id) + a.POP100);
}
const popTotal = [...pop.values()].reduce((s, v) => s + v, 0);
for (const f of precincts) f.properties.voters = Math.round((pop.get(f.properties.id) / popTotal) * REGISTERED_TOTAL / 10) * 10;

// 2. polling places, the precincts each serves, and target officers
const placesRaw = read(path.join(dataDir, 'polling.geojson')).features;
const precinctById = new Map(precincts.map((f) => [f.properties.id, f]));
const places = placesRaw.map((f, i) => {
  const p = f.properties; const ids = [p.PREC_IDENT, p.PREC_IDENT2].filter((x) => x != null).map(String);
  const [lng, lat] = f.geometry.coordinates;
  return { id: 'recPlace' + String(i).padStart(9, '0'), name: title(p.DESCRIPTION), address: [p.STREET_NUMBER, title(p.STREET_NAME)].filter(Boolean).join(' ') + (p.CITY ? ', ' + title(p.CITY) : ''),
    precincts: ids, precinctNames: ids.map((id) => (precinctById.get(id) || { properties: { name: title(p.PRECINCT) } }).properties.name),
    district: title(p.DISTRICT), lat: +lat.toFixed(6), lng: +lng.toFixed(6), voters: ids.reduce((s, id) => s + ((precinctById.get(id) || {}).properties?.voters || 0), 0) };
});
// officers per precinct = 6 + 6 * share^g, with g chosen so the county total lands near 2,500
const served = precincts.filter((f) => places.some((p) => p.precincts.includes(f.properties.id)));
const vs = served.map((f) => f.properties.voters), vmin = Math.min(...vs), vmax = Math.max(...vs);
const officersFor = (v, g) => Math.max(MIN_OFF, Math.min(MAX_OFF, Math.round(MIN_OFF + (MAX_OFF - MIN_OFF) * Math.pow((v - vmin) / (vmax - vmin || 1), g))));
let best = 1, bestErr = Infinity;
for (let g = 0.05; g <= 3; g += 0.01) { const t = served.reduce((s, f) => s + officersFor(f.properties.voters, g), 0); if (Math.abs(t - TOTAL_OFFICERS) < bestErr) { bestErr = Math.abs(t - TOTAL_OFFICERS); best = g; } }
for (const f of served) f.properties.target = officersFor(f.properties.voters, best);
for (const p of places) p.target = p.precincts.reduce((s, id) => s + ((precinctById.get(id) || {}).properties?.target || 0), 0);
const placeByPrecinct = new Map(); for (const p of places) for (const id of p.precincts) placeByPrecinct.set(id, p);
for (const f of precincts) { const pl = placeByPrecinct.get(f.properties.id); if (pl) { f.properties.place = pl.name; f.properties.placeTarget = pl.target; f.properties.shared = pl.precincts.length > 1 ? pl.precinctNames.join(' + ') : ''; } }

// 3. made-up poll workers (a rough model of the real roster; real Airtable data replaces all of this)
//  - 5,000 people: 3,500 available, 1,000 not available, 500 no response
//  - party across everyone: 50% Democratic, 25% Republican, 25% unaffiliated
//  - homes spread by population; about 3% live in a neighboring county
//  - each polling place is filled toward ~50% D / 30% R / 20% unaffiliated from nearby available people,
//    so ~95% serve within about 10 miles of home; Republican slots often go unfilled, as in real life
const FIRST = ['James','Mary','Robert','Patricia','John','Jennifer','Michael','Linda','David','Elizabeth','William','Barbara','Richard','Susan','Joseph','Jessica','Thomas','Sarah','Charles','Karen',
  'Daniel','Lisa','Matthew','Nancy','Anthony','Sandra','Mark','Ashley','Steven','Emily','Andrew','Donna','Paul','Michelle','Joshua','Carol','Kevin','Amanda','Brian','Melissa','George','Deborah',
  'Priya','Wei','Minh','Hyun','Fatima','Carlos','Maria','Jose','Ana','Luis','Mohammed','Aisha','Kofi','Amara','Raj','Anjali','Sofia','Diego','Mei','Hannah','Grace','Omar','Leila','Tran','Samuel','Ruth'];
const LAST = ['Smith','Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Rodriguez','Martinez','Hernandez','Lopez','Gonzalez','Wilson','Anderson','Thomas','Taylor','Moore','Jackson','Martin',
  'Lee','Perez','Thompson','White','Harris','Sanchez','Clark','Ramirez','Lewis','Robinson','Walker','Young','Allen','King','Wright','Scott','Nguyen','Hill','Flores','Green','Adams','Nelson','Baker',
  'Hall','Rivera','Campbell','Mitchell','Carter','Roberts','Kim','Park','Patel','Shah','Chen','Wang','Tran','Pham','Ali','Khan','Haile','Mensah','Okafor','Silva','Cohen','Murphy','Sullivan','Reyes'];
const miles = (a, b) => { const dy = (a[1] - b[1]) * 69, dx = (a[0] - b[0]) * 69 * Math.cos((a[1] * Math.PI) / 180); return Math.hypot(dx, dy); };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const deck = (spec) => shuffle(Object.entries(spec).flatMap(([k, n]) => Array(n).fill(k)));
const N = 5000;
const statuses = deck({ Available: 3500, 'Not available': 1000, 'No response': 500 });
const parties = deck({ Democratic: 2500, Republican: 1250, Unaffiliated: 1250 });
// homes: pick a precinct weighted by voters, then a random point inside it
const cum = []; let acc = 0; for (const f of precincts) { acc += f.properties.voters || 0; cum.push(acc); }
const neighbors = counties.filter((f) => !f.properties.fairfax && /Loudoun|Prince William|Arlington|Alexandria|Falls Church|Fairfax \(city\)|Manassas/.test(f.properties.name));
function randomIn(f) { const b = bbox(f.geometry); for (let t = 0; t < 200; t++) { const pt = [b[0] + rnd() * (b[2] - b[0]), b[1] + rnd() * (b[3] - b[1])]; if (inGeom(pt, f.geometry)) return pt; } return null; }
const people = [];
for (let i = 0; i < N; i++) {
  let pt, home;
  if (rnd() < 0.03) { // neighboring county, within a few miles of Fairfax
    const fx = counties.find((f) => f.properties.fairfax);
    for (let t = 0; t < 400 && !pt; t++) { const c = pick(neighbors); const q = randomIn(c); if (q && precincts.some((p) => miles(q, polyCenter(p)) < 4)) pt = q, home = 'Outside Fairfax: ' + c.properties.name; }
    void fx;
  }
  if (!pt) { const r = rnd() * acc; const f = precincts[cum.findIndex((c) => c >= r)]; pt = randomIn(f); home = `${f.properties.name} (${f.properties.id})`; }
  people.push({ id: 'recWorker' + String(i).padStart(8, '0'), name: pick(FIRST) + ' ' + pick(LAST), status: statuses[i], party: parties[i], home,
    pt: [+pt[0].toFixed(5), +pt[1].toFixed(5)], place: null, role: '' });
}
function polyCenter(f) { const b = f._bb; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
// fill places in random order, slot by slot, from the nearest free available people of that party
const free = people.filter((p) => p.status === 'Available');
const MIX = [['Democratic', 0.5], ['Republican', 0.3], ['Unaffiliated', 0.2]];
for (const pl of shuffle([...places])) {
  const at = [pl.lng, pl.lat];
  const quota = MIX.map(([party, share]) => [party, Math.round(pl.target * share)]);
  quota[0][1] += pl.target - quota.reduce((s, q) => s + q[1], 0);
  if (rnd() < 0.1) quota[0][1] += 1; // a few sites end up over-assigned
  pl.assignedIds = [];
  for (const [party, n] of quota) {
    const pool = free.filter((p) => !p.place && p.party === party).map((p) => [miles(p.pt, at), p]).sort((a, b) => a[0] - b[0]);
    let got = 0;
    for (let slot = 0; slot < n; slot++) {
      if (party === 'Republican' && rnd() < 0.07) continue; // a Republican slot that nobody fills
      const open = pool.filter(([, p]) => !p.place);
      // about 1 in 20 comes from farther away (8 to 16 straight-line miles, roughly 10 to 20 by road)
      const band = rnd() < 0.05 ? open.filter(([d]) => d > 8 && d < 16) : open.filter(([d]) => d <= 7.5);
      const choice = band.length ? band[Math.min(band.length - 1, Math.floor(rnd() * rnd() * 6))] : open[0];
      if (!choice) break;
      choice[1].place = pl.id; pl.assignedIds.push(choice[1].id); got++;
    }
  }
  // chief and assistant chief: one from each major party where possible
  const mine = pl.assignedIds.map((id) => people[+id.slice(9)]);
  const d = mine.find((p) => p.party === 'Democratic'), r = mine.find((p) => p.party === 'Republican');
  const [chief, asst] = rnd() < 0.6 ? [d, r] : [r, d];
  for (const p of mine) p.role = p === chief ? 'Chief' : p === asst ? 'Assistant chief' : 'Officer';
}
for (const pl of places) { pl.assigned = pl.assignedIds.length; pl.staffing = pl.assigned < pl.target ? 'Needs workers' : pl.assigned > pl.target ? 'Over-assigned' : 'Fully staffed';
  const byParty = (x) => pl.assignedIds.filter((id) => people[+id.slice(9)].party === x).length;
  pl.mix = `${byParty('Democratic')} D · ${byParty('Republican')} R · ${byParty('Unaffiliated')} U`; delete pl.assignedIds; }
const placeById = new Map(places.map((p) => [p.id, p]));
const workers = people.map((p) => ({ id: p.id, name: p.name, status: p.status, party: p.party, role: p.place ? p.role : '', home: p.home,
  place: p.place, miles: p.place ? +miles(p.pt, [placeById.get(p.place).lng, placeById.get(p.place).lat]).toFixed(1) : null, lat: p.pt[1], lng: p.pt[0] }));
for (const f of [...precincts, ...counties]) delete f._bb;

fs.writeFileSync(boundsPath, JSON.stringify(bounds));
fs.writeFileSync(path.join(root, 'example-data.json'), JSON.stringify({
  source: { places: 'Fairfax County GIS, Polling_Places (edited 2026-10-09)', voters: 'Estimated from 2020 Census block population, scaled to ~' + REGISTERED_TOTAL.toLocaleString('en-US') + ' registrants', workers: 'Made up for the demo' },
  places: places.map(({ voters, ...p }) => ({ ...p, voters })), workers }));
const total = places.reduce((s, p) => s + p.target, 0); const dist = {}; for (const f of served) dist[f.properties.target] = (dist[f.properties.target] || 0) + 1; console.log('per-precinct targets', JSON.stringify(dist));
const asg = workers.filter((w) => w.place), cnt = (a, k) => a.reduce((m, w) => ((m[w[k]] = (m[w[k]] || 0) + 1), m), {});
console.log('assigned', asg.length, JSON.stringify(cnt(asg, 'party')), 'within 7.5 mi', (asg.filter((w) => w.miles <= 7.5).length / asg.length * 100).toFixed(1) + '%', 'status', JSON.stringify(cnt(workers, 'status')));
console.log(places.length, 'places, target total', total, '(g=' + best.toFixed(2) + ')', 'workers', workers.length,
  'outside county', workers.filter((w) => w.home.startsWith('Outside')).length, 'staffing', JSON.stringify(places.reduce((m, p) => ((m[p.staffing] = (m[p.staffing] || 0) + 1), m), {})),
  'precincts w/o place', precincts.filter((f) => !f.properties.target).map((f) => f.properties.name).join(', '));
