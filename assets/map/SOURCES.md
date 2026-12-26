# Sandala | village source layers

The origin is 32.5231227° N, 35.3237725° E at [Sandala](https://www.openstreetmap.org/#map=16/32.52312/35.32377). Units are metres. The game uses local east X and south Z. Blender uses east X, north Y and up Z. The local approximation uses x = (lon − 35.3237725) × 93945 and z = (32.5231227 − lat) × 110895.

## Streets and pavements

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The street data and derived road layers in streets.json, roads.json and tools/triangles.json are offered under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The street layer can also be exported from the game's credits.

The [OSM extract](https://api.openstreetmap.org/api/0.6/map?bbox=35.3115,32.5130,35.337,32.5325) was filtered by road type, projected and clipped around the playable area. It contains 63 mapped centre lines, about 12.84 km total. Road widths are estimates by road class. Three additional roads marked link connect the fictional race circuit, hill trail and parcel office. Traffic, kerbs, street furniture, markings and signs are artistic additions.

## Footprints and buildings

[Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) under the [Community Data License Agreement Permissive 2.0](CDLA-Permissive-2.0.txt). The full text accompanies the data. See the [global index](https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv) and [Israel quadkey 122112232](https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName=Israel/quadkey=122112232/part-00088-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz).

Machine-generated outlines were filtered and simplified, with some removed or cut to make room for road surfaces, venues and the circuit. homes.json contains 500 outlines. Building heights, facades and roof equipment are illustrative. Game venues do not indicate actual businesses or public facilities. [Google Maps](https://www.google.com/maps/@32.5231227,35.3237725,16z/data=!3m1!1e3) was consulted for visual context only. No Google imagery, traced shapes or mesh data is included.

The mosque is an original interpretation informed by [a view of the mosque](https://www.palestineremembered.com/GeoPoints/Sandala_1548/Picture_117350.html), [the minaret](https://commons.wikimedia.org/wiki/File:Sandela-m.jpg) and [a panorama of the village](https://commons.wikimedia.org/wiki/File:10.11.20_09_Sandale.jpg). Its location, dimensions and orientation are approximate.

## Terrain and agriculture

[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). SRTM and GMTED2010 data courtesy of the U.S. Geological Survey. [Source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The Skadi N32E035 elevation tile is resampled to a 30 m grid in elevation.json. A 45 m Gaussian smooths local noise and roof returns. ground.json holds metres relative to the smoothed village origin. The circuit is levelled, and the north edge blends into a fictional hill climb beyond the mapped village. The game and Blender share the same surface for the village.

Contains modified Copernicus Sentinel data 2025. [Sentinel-2 Cloud-Optimized GeoTIFFs](https://registry.opendata.aws/sentinel-2-l2a-cogs/) via Earth Search, Element 84. Observations from [15 March](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36SYB_20250315_0_L2A) and [24 May](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36SYB_20250524_0_L2A) use the 10 m red and near-infrared bands. The local window is projected into UTM 36N. Scene classification filters invalid, shadow and cloud pixels. The 151 × 115 samples in vegetation.json store NDVI × 100 for each date plus May red reflectance in percent. Field colour is an artistic mapping of that index. It does not establish crop types, tree species, individual greenhouse positions or legal parcel boundaries. No satellite photographs are bundled.

Of the 500 outlines, 60 are long rectangles on the outskirts. Their proportions suggest agricultural structures, so they are depicted as covered rows. This is an inference. Additional greenhouse clusters use the vegetation and brightness samples to suggest plausible locations, subject to road and building clearance.

## Rebuilding

The distributed JSON files are ready for use. To rebuild the metric layers, put the two original downloads above in tools/sandala.osm and tools/footprints.gz and run Python with Shapely 2.1 or newer. Live data can change. For the bundled snapshot, run only the Blender command to use the saved triangles directly.

```sh
python tools/elevation.py
python tools/prepare_map.py
python tools/plots.py
blender --background --factory-startup --python-exit-code 1 --python tools/build_village.py
```

Run commands from the root containing assets and tools. Blender 4.5.3 LTS was used to extrude the connected surfaces and export geometry. Sandala.blend contains editable terrain, pavement, dirt, road surfaces, a mosque and simplified building volumes. Detailed homes, vegetation, greenhouses and vehicles are rendered separately in Three.js. The Blender command regenerates Sandala.blend and assets/map/roads.json.

To recreate the vegetation samples separately, run the following with Node.js 22 or newer. This reads small windows of the original public data. The game itself needs no network access.

```sh
npm install --prefix .local-tools/fields --no-save --ignore-scripts geotiff proj4
node tools/vegetation.mjs
```
