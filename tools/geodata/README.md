# Building the Sandala geographic layers

The game and offline tests use the distributed files in `assets/geodata/`. A player never needs GIS software, an API token or a background connection. [Source notes and limitations](../../assets/geodata/SOURCES.md) cover licensing, measurements, omissions and imagery dates.

## Developer setup

Use Python 3.12 and Node 22 or newer. Run from the project root. The Python scripts check `.local-tools/geo` before installed site packages. Run without Python's optimization flag so assertions stay enabled.

```sh
python -m pip install --target .local-tools/geo -r tools/geodata/requirements.txt
python tools/geodata/validate.py
python tools/geodata/test_edits.py
```

The validation command checks the distributed GeoJSON and JSON geographic layers without downloading any source data. Check the playable extent, relative elevations, connected components, landmark positions, georeferencing and collision clearances before accepting a new version.

The street renderer and navigator share the same road profiles. A positive one-way flag follows vertex order. The compiler reverses negative one-way source lines before export. The Blender inspection objects include direction, roundabout and route reference when present. Run `node --test tools/test_wayfinding.mjs` after updates to check directed journeys and shop stops.

## Rebuilding with sources

```sh
python tools/geodata/acquire.py
# Optional. Skip both lines if keeping the supplied vegetation grid.
npm install --prefix .local-tools/fields --no-save --ignore-scripts geotiff proj4
node tools/vegetation.mjs --world
python tools/geodata/build.py
python tools/geodata/validate.py --source
npm run build
```

1. The first command fetches one compact local [Overpass](https://overpass-api.de/) query plus the pinned regional Microsoft building and Skadi elevation tiles when missing. There is no retry loop. Respect upstream response codes and wait before attempting a failed download again. Use `--offline` to verify caches and `--refresh-osm` to intentionally replace a previously cached OSM extract. Keep the raw XML and private development references outside published packages. They may contain metadata or features outside the playable region.
2. The compiler reads `.local-tools/geodata/overpass.osm`, `tools/footprints.gz` and `tools/N32E035.hgt.gz`. Overpass may change on a fresh download. The stored query bounds, source data timestamp and checksum identify the bundled snapshot. Save the original private cache for an identical rebuild. If a pinned third-party download changes, verify its provenance before updating the expected digest. No personal OSM metadata enters the output.
3. The optional Sentinel sampling script fills missing band caches. The distributed 401 × 401 grid is sufficient for normal builds. Regenerate this grid before compiling if the source scenes or sampling window change. Update the expected scene dates and window in the sampler and validator together.
4. The geographic compiler transforms WGS84 coordinates to local metres, clips to the reviewed polygon, classifies roads, preserves shared vertices, estimates selected attributes, resolves overlapping footprints, masks road corridors and generates two elevation levels. It emits `world.json`, `horizon.json`, `entries.json`, `stops.json`, `commerce.json`, `report.json` and `tools/geodata/sandala.geojson`. The GeoJSON uses longitude and latitude in that order and contains WGS84 feature rings for development inspection. Use QGIS to compare the features with an independently licensed reference. Runtime mesh construction and collision indexing read the local metre layers.
5. Source validation checks the pinned compressed files, Overpass snapshot, request metadata and all rebuilt layers in memory. If any sampled Sentinel bands for this grid are present in `.local-tools/cogs`, all six are required. The validator independently recomputes the two vegetation indices, invalid-cell masks and brightness values. Without sampled bands it explicitly reports that only the distributed vegetation grid was checked.
6. Rebuild the web project after corrections. Test the map at the mosque, school, village approaches, tracks and world limits. The application should never rely on a live mapping response.

## Public bus platforms and business pins

`build.py` also generates two local layers. `validate.py` checks both offline. Neither requires a live connection during play.

- `stops.json` contains 11 named public bus platforms from the same [OpenStreetMap](https://www.openstreetmap.org/copyright) snapshot under ODbL. Each ID begins with `n` followed by the node number. For example, [5210707634](https://www.openstreetmap.org/node/5210707634) is the west-quarter stop. The exporter requires the `highway=bus_stop` and `public_transport=platform` tags, three source labels and a point inside both the village polygon and the riding area. Source verification reproduces the records from the local XML. A platform pin can fall inside an estimated road width. Sign placement and shelter design are artistic. Routes, schedules, contacts and operator details are excluded.
- `commerce.json` contains one approximate point from [Overture Places](https://docs.overturemaps.org/guides/places/), release 2026-12-16.0. The pin identifies a nursery on the northwestern approach. It carries a Meta source date of 2026-12-07 and CDLA-Permissive-2.0 for all contributing records. The [license text](../../assets/map/CDLA-Permissive-2.0.txt) is included in this separate dataset. [B144](https://www.b144.co.il/b144_sip/481404134470675D4E120C134672655940/) corroborates the Arabic name and right-hand side of the approach. [Easy](https://easy.co.il/page/26161615) lists the nursery in Sandala. The English label is a translation. Existence confidence of 0.938 gives no independent guarantee of location, current operation, entrance or facade appearance. A second flower-and-gift record with confidence 0.690 was excluded because the central pin conflicts with public descriptions of an entrance location and could duplicate the nursery. No business affiliation is implied. Personal details, street addresses and raw directory data are excluded.

The approved identifier and tile coordinates in `commerce.py` are the offline registry. To verify independently, use the [Overture PMTiles documentation](https://docs.overturemaps.org/examples/overture-tiles/) to inspect the selected [places archive](https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-12-16.0/places.pmtiles) at zoom 14, column 9799, row 6625. The optional online check below reads only the 2,572-byte range belonging to that tile, validates the checksum, and matches the GERS ID, source name, coordinates, source metadata and licensing. The data stays in memory. Recheck category, geographic plausibility and license before repinning a future release. Keep unverified community photos out of distributable assets.

```sh
python tools/geodata/stops.py --write
python tools/geodata/stops.py
python tools/geodata/commerce.py --write
python tools/geodata/commerce.py --source
python tools/geodata/validate.py --source
python tools/geodata/test_edits.py
```

## Reading and refreshing the audit

Run `python tools/geodata/validate.py --source --write-report` when only audit calculations have changed. It updates `assets/geodata/report.json` after the source rebuild matches the distributed world, GeoJSON, boundary crossings and horizon. Run `python tools/geodata/validate.py --source` again to check the saved measurements. Both commands work offline with the local caches. Normal validation without `--source` checks the distributed layers and recomputes the coverage section.

- `coverage.roads.components` includes all mapped ways, even paths. `coverage.roads.navigation` excludes paths and disabled lines. It follows each directed edge from the projected spawn and traverses the reverse graph to count return journeys. A junction has at least three distinct neighbours. A shared position may simply join two parts of a road.
- `comparison.roads` counts clipped source highways of at least 0.5 m. It compares exported lines with full-precision local OSM coordinates, allowing 1 cm rounding error, or 2 cm at the clip boundary. It checks every shared position against the original references and flags coincident yet unconnected nodes. Manually reshaped ways and affected junctions are counted separately. A second crossing between two already connected roads also needs a shared vertex.
- `comparison.scale` compares straight distances between local road vertices with the corresponding zero-height WGS84 chords. `comparison.village` uses the unrounded source ring. `osm.area` uses the projected centimetre-rounded ring employed by the game. The two areas can differ slightly.
- `comparison.footprints` includes eligible, fully contained candidates before duplicate removal and clipping. Retained percentages use the area of accepted source outlines only. They measure how much of those outlines survived trimming. `comparison.landUse` sums symmetric differences separately for each source way, including overlaps.
- `comparison.terrain` reports differences between every absolute core-grid elevation and the raw bilinear DEM sample at that location. It measures smoothing, manual adjustments and output rounding. Independent survey error remains unknown.
- `entries.json` contains the mapped place boundary and inbound vehicle crossings. The compiler excludes outbound-only crossings and tangencies. The sectors describe directions from the map origin. Official entrance names, signs and access arrangements require separate evidence.

## Manual changes

The included Sandala-World.blend is a metric inspection scene for the current geographic layers. The older Sandala.blend belongs to Classic adventure. Regenerate the inspection scene with Blender 4.5 from the project root after rebuilding the data.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/geodata/scene.py
```

This command writes Sandala-World.blend. Save any manual Blender experiments under another name first. Scene X is east, Y is north, and Z is up. Source IDs are attached to road corridors and extruded footprint objects. The layers show terrain, road widths, building volumes, land-use edges and public anchors. The detailed facades, trees, weather and real-time materials are generated separately by the browser. Rebuilding the game does not read back from Blender.

The sixth Blender collection contains the village boundary, crossing markers linked to source roads and the Ride start arrow. Save your work in a separate copy of the scene. In Object Properties → Custom Properties, edit a building's `height_estimate` or `model`, an unsplit road's `width` or `surface`, or a public anchor's `scale`, `rotation` (radians) or `model`. Move Ride start in XY and rotate it around Z. Other object transforms and mesh changes are for inspection only.

```sh
blender --background Sandala-World.blend --python-exit-code 1 --python tools/geodata/draft.py -- --test
blender --background MyChanges.blend --python-exit-code 1 --python tools/geodata/draft.py
```

Run the first command on a freshly generated scene to test round-trip export in memory. The second makes a review draft in the ignored `tools/geodata/references/` folder only when something changed. Both the compiled layer and the existing corrections must still match the source digests recorded by Blender. Review the draft against `edits.json`, copy the approved changes into that file and run the build and validation commands above. Geometry changes to roads, planting, terrain and additional sites stay in the JSON workflow below.

Only trusted developers edit files. There is no player-accessible editor. Keep `region.json`, `edits.json` and any licensed model changes under version control and review differences in `report.json` before release. The compiler never rewrites these edit files.

- Set map dimensions, metre increments, default widths and heights, origin, site relation, playable rectangle, chunk size, exclusion polygons and default spawn way in `region.json`. Order is minimum X, minimum Z, maximum X, maximum Z. The compiler clips imported features before they reach clients. Evaluate new boundaries against sensitive areas and neighboring communities before refreshing data. The shipped tile sources are regional. A larger region may require different tiles and a new Sentinel sampling window.
- Use local metre pairs `[x,z]` in edit coordinates, except geographic marker anchors. Zero yaw faces north. Positive quarter-turn faces west. Set `spawn` to an asphalt point `[x,z,yaw]`, or leave it null for the nearest point on the configured source way.
- Identify mapped features by `w` plus OSM way ID, with an optional clipped-part suffix. Machine-derived IDs begin with `m` and are derived from source geometry. A changed roof polygon may need a new key. Unresolved keys stop regeneration to protect previous edits.
- A road edit uses the original unsplit way ID. Allowed fields include `points`, `surface`, `width` and `omit`. Reuse the same coordinates at each intended junction. Widths use metres. Surfaces are asphalt, gravel, dirt or path. Never extend mapped roads to reach fictional venues.
- Building edit records accept `height`, `kind`, `model`, `rotation`, `scale`, `lod` and `omit`. Height uses metres. Use the exported ID, for example `"w1078517342": {"height": 7.2}` inside the buildings object. Change only values supported by a reference or identify them as approximations in release notes.
- Landmark edits can replace the exterior or change the rotation in radians, positive uniform scale, Arabic label `ar`, display name `name`, collision flag and `lod` pair of near and far distances. Mosque collisions stay disabled. For a new public site use a key beginning with `custom-` and provide `lat`, `lon`, `kind`, `ar`, `name` and `reference` as an HTTPS public source. Supply a local metre `points` footprint if available. Reference names and URLs should never identify private residents.
- Put authorized self-contained GLB or glTF files under `assets/landmarks/`, such as `assets/landmarks/public-hall.glb`. Embed textures and buffers. Use metre units with the pivot at ground level. Missing or invalid optional model files fall back to generated geometry where available. Private reference photos belong in the ignored `tools/geodata/references/` directory. Do not publish them in game bundles.
- For terrain, append a radial correction with numeric `x`, `z`, positive `radius` and signed `delta` in metres. The correction fades quadratically to zero and applies to both elevation grids. Verify resulting road grades and DEM continuity.
- For vegetation, supply records with `x`, `z`, `kind` and optional `scale`. Supported choices are olive, cypress, grass, rock and bush. The production script rejects conflicts with roads or structures. Botanical choices are illustrative.
- Add fictional competitions in the separate closed-course registry in `circuits.js`. Keep game-only services and race layouts out of the geographic sources. Maintain separate namespaces for trial records and saves.

GIS coordinates are approximate, and the compiled layers are intended for play. They must not be used as real-road directions, boundary determinations or proof of access.
