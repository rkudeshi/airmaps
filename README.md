# Air Maps

Plots records from an Airtable base on a Fairfax County street map, to help match poll workers to polling places.

**Proof of concept.** Live at https://airmaps.raviudeshi.com once Pages is on. Open the site, paste an Airtable personal access token (make one at https://airtable.com/create/tokens, name it "Air Maps", scopes `data.records:read` + `schema.bases:read`), then add a layer per table.

- Each table is a layer; pick base, table and view (the view's filters apply).
- Location comes from an Airtable Map extension geocache field, latitude/longitude fields, or one "lat, lng" field.
- Pins are colored by a single select field using Airtable's own choice colors; the legend toggles choices.
- Clicking a pin shows chosen fields and links to the record.
- The token is kept in the browser's localStorage and sent only to api.airtable.com.

The street map is self-hosted: OpenStreetMap data from Protomaps, Fairfax County only, rendered with MapLibre. No map API key needed.

## Layout

- `index.html` — the whole app (MapLibre CSS inlined).
- `tiles/*.txt`, `fonts/**.txt` — map tiles and label glyphs as gzipped, base64 bundles.
- `basemap-layers.json` — map style layers (light and dark).
- `tools/` — scripts that rebuild the above (`extract.mjs` downloads tiles, `bundle.mjs` packs them, `style.mjs` writes the style, `build.mjs` inlines CSS into `src.html`).

Map data © OpenStreetMap contributors, Protomaps.
