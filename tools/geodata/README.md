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

## Rebuilding with sources

The packaged map includes the compiled OSM routing attributes in `assets/geodata/routes.json`. To refresh these after rebuilding the base map, request the following JSON from an Overpass endpoint and save the response locally at `.local-tools/geodata/streets-raw.json`.

```text
[out:json][timeout:48];
(way["highway"](32.5169,35.3098,32.5409,35.3318);relation(21236810););
out geom;
```

Run `node tools/geodata/roads.mjs` after rebuilding world.json. It checks each clipped road against the corresponding source way before writing the road profiles, boundary and inbound crossings. Review changed OSM geometry and entrance order against `villageRoads.js` before accepting a refresh. The numerical tolerance measures processing consistency only. Run `node --test tools/test_routes.mjs tools/test_traffic.mjs` from the full source package, then rebuild and run `npm run test:district`.

```sh
python tools/geodata/acquire.py
python tools/geodata/build.py
python tools/geodata/validate.py --source
npm install --prefix .local-tools/fields --no-save --ignore-scripts geotiff proj4
node tools/vegetation.mjs --world
npm run build
```

1. The first command fetches one compact local [Overpass](https://overpass-api.de/) query plus the pinned regional Microsoft building and Skadi elevation tiles when missing. There is no retry loop. Respect upstream response codes and wait before attempting a failed download again. Use `--offline` to verify caches and `--refresh-osm` to intentionally replace a previously cached OSM extract. Keep the raw XML and private development references outside published packages. They may contain metadata or features outside the playable region.
2. The compiler reads `.local-tools/geodata/overpass.osm`, `tools/footprints.gz` and `tools/N32E035.hgt.gz`. Overpass may change on a fresh download. The stored query bounds, source data timestamp and checksum identify the bundled snapshot. Save the original private cache for an identical rebuild. If a pinned third-party download changes, verify its provenance before updating the expected digest. No personal OSM metadata enters the output.
3. The geographic compiler transforms WGS84 coordinates to local metres, clips to the reviewed polygon, classifies roads, preserves shared vertices, estimates selected attributes, resolves overlapping footprints, masks road corridors and generates two elevation levels. It emits `world.json`, `horizon.json`, `report.json` and `tools/geodata/sandala.geojson`. The GeoJSON uses longitude and latitude in that order and contains WGS84 feature rings for development inspection. Use QGIS to compare the features with an independently licensed reference. Runtime mesh construction and collision indexing read the local metre layers.
4. The source validation command compares every mapped line and clipped land polygon with downloaded ways, checks public anchors inside reference polygons, reproduces the building list and DEM, and validates road widths against building outlines. It fails on unsupported grade-separated crossings, unresolved corrections and unexpectedly steep slopes. Inspect changed sites and land coverage by eye as well. These tests do not measure real survey precision.
5. The optional Sentinel acquisition script refreshes seasonal samples. The distributed 401 × 401 grid is sufficient for normal builds. It can stay unchanged when correcting isolated building exteriors.
6. Rebuild the web project after corrections. Test the map at the mosque, school, village approaches, tracks and world limits. The application should never rely on a live mapping response.

## Manual changes

The included Sandala-World.blend is a metric inspection scene for the current geographic layers. The older Sandala.blend belongs to Classic adventure. Regenerate the inspection scene with Blender 4.5 from the project root after rebuilding the data.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/geodata/scene.py
```

This command writes Sandala-World.blend. Save any manual Blender experiments under another name first. Scene X is east, Y is north, and Z is up. Source IDs are attached to road corridors and extruded footprint objects. The layers show terrain, road widths, building volumes, land-use edges and public anchors.

### Detailed houses

The editable `Sandala-Houses.blend` scene contains 524 buildings. Use the full source checkout to regenerate it. The following commands overwrite the generated scene, linked glTF library and layout. Preserve manual edits separately.

```sh
node tools/plan_houses.mjs
blender --background --factory-startup --python-exit-code 1 --python tools/build_houses.py
blender --background --factory-startup Sandala-Houses.blend --python-exit-code 1 --python tools/check_houses.py
npm run test:buildings
npm run build
```

The survey reuses the terrain and street-facing wall calculations in `architecture.js`. Edit prototypes in the Blender generator scripts. The exporter packs six terrain-independent masonry images, computes vertex occlusion and exports prototype meshes once into `assets/masonry/houses.glb`. Each linked instance keeps the survey ID, side, floor and bay in its name. `layout.json` indexes these parts in floor-major order, with ~ for a double-width continuation and . reserved for a ground-floor storefront. A browser build loads the two exports from disk, so changing a native file alone has no effect on the game. The browser also renders roof equipment, public landmarks, farm structures, gardens and shops separately.

The glass reflection uses a pre-rendered panorama of a single street in the game. Run `node tools/bake_glazing.mjs` after major changes to regenerate the image with Chrome. Its orientation follows the viewer. The reflection does not track traffic or individual buildings facing a window.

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
