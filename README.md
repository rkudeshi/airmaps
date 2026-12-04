# AirMaps

Shows Airtable views on a map. Nothing in the app is specific to elections: each layer is an Airtable view, and you decide which field colors the pins, which fields filter them, and which fields can be changed from the map. The site opens on a start screen: connect your own Airtable, or load the sample base (real Fairfax County polling places with made-up poll workers), which behaves like a connected base. Fairfax County boundaries are optional reference layers: on for the sample, off for your own data until you turn them on.

Live at https://airmaps.raviudeshi.com. The site opens on a welcome screen that explains what AirMaps does, then walks you through it: **Connect my Airtable** shows how to make a key (an Airtable personal access token named "AirMaps", scopes `data.records:read` + `schema.bases:read`, plus `data.records:write` if people should change records from the map) and where to paste it. Adding a view is one question at a time: which base, which table, which view, then how the pins look. Less common settings sit under **More options**. The **?** button brings the welcome screen back.

- **Layers.** Any number, each from a base, table and view (the view's filters apply). By default a pin's card shows the fields visible in that view, so changing the view in Airtable changes the card.
- **Location** comes from an Airtable Map extension geocache field, latitude/longitude fields, or one "lat, lng" field.
- **Color and filters.** In each layer's card, pick any single select, multiple select or checkbox field to color the pins (Airtable's own choice colors), and add as many filter fields as you like; each filter's chips show or hide values.
- **Find nearby.** From any pin, list records of another layer within a distance (straight line) or inside an area you draw on the map. If that layer's table has a link field pointing at the pin's table, an **Assign** button sets it. Undo puts the old value back.
- **Change fields from a card.** Single-select and checkbox fields you mark as editable can be changed in the pin's card.
- **Saved views.** Name and save the current filters, boundaries and search. Saved in the browser.
- **Reference boundaries** (Fairfax County outline, neighboring counties, 9 supervisor districts, precincts with registered voters). Toggle in the panel.
- **Stays current.** Every 30 seconds each layer asks Airtable whether anything in its view changed (one small request) and reloads if so; everything reloads every 5 minutes. Requests are paced under Airtable's 5-per-second limit.

**Privacy.** The site is static: no server, database or accounts. The browser talks to api.airtable.com directly; the token and settings stay in that browser's localStorage. The only writes are changes a person makes (Assign, editable fields).

The street map is self-hosted (soft gray OpenStreetMap data from Protomaps, Fairfax County and neighbors, rendered with MapLibre). No map API key and no paid services.

## Layout

- `index.html` — the whole app (MapLibre CSS inlined).
- `tiles/*.bin` — gzipped bundles of vector tiles; `fonts/` — label glyphs.
- `example-data.json` — what the site shows before Airtable is connected: the real November 2026 polling places (Fairfax County GIS), registered voters per precinct from the county's November 2026 results report (`tools/registered-2026-11.json`), target officers per precinct, and 5,000 made-up poll workers.
- `boundaries.json` — county, supervisor district and precinct boundaries (Fairfax County GIS, US Census TIGERweb).
- `basemap-layers.json` — map style layers (light and dark).
- `tools/` — scripts that rebuild the above: `extract.mjs` downloads tiles, `bundle.mjs` packs them, `style.mjs` writes the gray style, `boundaries.mjs` builds boundaries.json, `examples.mjs` builds example-data.json and adds voters/targets to precincts (run it after boundaries.mjs), `build.mjs` turns `src.html` into `index.html`. Edit `tools/src.html`, then run `node tools/build.mjs`.

Map data © OpenStreetMap contributors, Protomaps.
