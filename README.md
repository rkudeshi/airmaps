# Air Maps

Plots records from an Airtable base on a Fairfax County street map, to help match poll workers to polling places.

**Proof of concept.** Live at https://airmaps.raviudeshi.com once Pages is on. Open the site, paste an Airtable personal access token (make one at https://airtable.com/create/tokens, name it "Air Maps", scopes `data.records:read` + `schema.bases:read`), then add a layer per table.

- Each table is a layer; pick base, table and view (the view's filters apply).
- Location comes from an Airtable Map extension geocache field, latitude/longitude fields, or one "lat, lng" field.
- Pins are colored by a single select field using Airtable's own choice colors; the legend toggles choices.
- Clicking a pin shows chosen fields and links to the record.
- The token is kept in the browser's localStorage and sent only to api.airtable.com.

- Boundaries (toggle in the panel): Fairfax County outline, neighboring counties, the 9 supervisor districts, and precincts. Clicking inside a precinct shows its number, district and polling place.
- Pins stay current: every 30 seconds each layer asks Airtable whether anything in its view changed (one small request) and reloads if so; everything reloads every 5 minutes. Requests are paced under Airtable's 5-per-second limit.

The street map is self-hosted (soft gray OpenStreetMap data from Protomaps, Fairfax County and neighbors, rendered with MapLibre). No map API key and no paid services.

## Layout

- `index.html` — the whole app (MapLibre CSS inlined).
- `tiles/*.bin` — gzipped bundles of vector tiles; `fonts/` — label glyphs.
- `example-data.json` — what the site shows before Airtable is connected: the real November 2026 polling places (Fairfax County GIS), registered voters per precinct from the county's November 2026 results report (`tools/registered-2026-11.json`), target officers per precinct, and 5,000 made-up poll workers.
- `boundaries.json` — county, supervisor district and precinct boundaries (Fairfax County GIS, US Census TIGERweb).
- `basemap-layers.json` — map style layers (light and dark).
- `tools/` — scripts that rebuild the above: `extract.mjs` downloads tiles, `bundle.mjs` packs them, `style.mjs` writes the gray style, `boundaries.mjs` builds boundaries.json, `examples.mjs` builds example-data.json and adds voters/targets to precincts (run it after boundaries.mjs), `build.mjs` turns `src.html` into `index.html`. Edit `tools/src.html`, then run `node tools/build.mjs`.

Map data © OpenStreetMap contributors, Protomaps.
