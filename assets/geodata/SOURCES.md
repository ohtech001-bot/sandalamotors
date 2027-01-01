# Sandala · صندلة · סנדלה

This report describes the geographic exploration area in dataset 1.0.0. All geographic layers are bundled locally. The earlier village mode, its game services, the mountain trail and closed courses have separate art and game layouts. They do not establish the location of any real service or road.

## Runtime street layer

The new village appearance uses [Apple satellite view](https://maps.apple.com/?ll=32.52312,35.32377&z=17&t=k) and [Google aerial view at the southern bend](https://www.google.com/maps/@32.5204132,35.3233585,236m/data=!3m1!1e3) for visual comparison. The pale roof in the yard has an estimated size, orientation and height. The service area is represented by the original routable paths over continuous ground. The observed roof has no assigned tenant. The original Liwan and Pizza pins are unchanged.

Owner-provided driving footage informed curb paint, loop railings, bus shelters, bump markings, overhead lines, residential stone finishes and curbside activity. The 768 m street ride is a game itinerary. Lane widths, parked vehicles, hump and pole locations, roof fixtures, olive rows, yards and storefront designs are illustrative. No video frames, audio, identifiers, photographs or map tiles from these references are shipped.

The packaged base dataset is unchanged. `sandalaStreets.js` joins three gaps (about 197 m in total) using existing road nodes, interpolated intersections and clearance between mapped buildings. These are estimated in-game links with approximate widths. The OSM-derived network remains under ODbL 1.0. The street layer is included with the map archive.

Visual checks used [Apple Maps](https://maps.apple.com/?ll=32.52312,35.32377&z=17) for local street names and alignment, [Google Maps aerial view](https://www.google.com/maps/@32.5229526,35.3240221,362m/data=!3m1!1e3) for the street pattern and field edges, and the [2012 road-level view](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=32.526184,35.3189829&heading=114) for the approach. Street name extents, lettering, planting, yard walls and agricultural structures are visual interpretations. No Google or Apple tiles or photographs are packaged. The game uses local geometry and only opens external map links on request.

## Scope and coordinate system

The road supplement `routes.json` is derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. Overpass timestamp 2026-12-27T14:03:57Z. It adds tagged travel direction, roundabout and road references, the [community-mapped village ring](https://www.openstreetmap.org/relation/21236810) and inferred crossings. Single-lane widths, sign placement, islands, markings, traffic, frontage, greenhouse and shed rendering are illustrative. [Google Maps](https://www.google.com/maps/@32.52312,35.32377,17z) and the July 2012 Street View approach were visual references only. No Google imagery or tiles are distributed.

The local origin is 32.52312° N, 35.32377° E. One unit is one metre. East is positive X, south is positive Z and north is up on the map. Conversion uses the WGS84 ellipsoid at the origin with 93,952.70918 m per degree longitude and 110,896.00487 m per degree latitude. The local linear approximation introduces sub-metre scale errors over this window. Centimetre rounding of vertices does not imply survey precision.

| Extent | Coverage |
| --- | --- |
| Terrain and vegetation grid | 4,000 × 4,000 m. Southwest 32.50508509° N, 35.30248269° E. Northeast 32.54115491° N, 35.34505731° E. |
| Playable region | X from −1,250 to 720 m, Z from −1,940 to 640 m. Area 5.0826 km². |
| [Mapped Sandala place boundary](https://www.openstreetmap.org/relation/21236810) | 0.498 km². Its whole polygon falls inside the playable region. The place boundary is community mapping, not a legal survey. |
| Distant landscape | Heights only, up to ten kilometres from the origin on each axis. This low-detail terrain provides the skyline. |

The requested 16 km² window extends into other communities and areas unsuitable for a riding game. Play is confined to the village and a selected stretch of open countryside. This is a fictional riding environment. Map inclusion does not imply real-world access, permissions or road safety.

## OpenStreetMap

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The OpenStreetMap data and derived geographic database are distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Downloadable feature data includes local layers in `world.json` and WGS84 GeoJSON in `sandala.geojson` in the map source package. Retain this notice and the additional source notices below in redistributions. Attribution also appears on the game map.

The [Overpass API](https://overpass-api.de/) response reports an OSM base timestamp of 2026-12-26 02:05:47 UTC. The query envelope was 32.5050° to 32.5412° N and 35.3024° to 35.3451° E. No raw OSM contributors, addresses, personal names or private interior details are included in the feature export.

| Mapped layer | Measured result |
| --- | --- |
| Roads and paths | 124 source ways clipped to 125 lines, 33.444 km in total including 3 paths. There are 868 distinct positions and 149 points shared by multiple lines. |
| Agricultural tracks | 37 segments, 15.844 km. Surface tags are incomplete. The dirt and gravel split is an artistic estimate. Widths are class defaults as no local numeric widths were supplied. |
| Connectivity | 123 lines share one graph of 32.677 km. A 758.87 m [track](https://www.openstreetmap.org/way/414383590) is separated by 12.31 m. A 7.31 m [edge stub](https://www.openstreetmap.org/way/785773624) is separated by 54.80 m. No connectors have been invented. |
| Land use | 32 clipped polygons including 13 farmland pieces covering about 4.24 km², 3 forest pieces, 5 scrub pieces and public recreation areas. Some polygons overlap. Field edges represent mapped land use, not precise parcel lines. |
| Markers | Eight public site polygons. The [mosque](https://www.openstreetmap.org/way/1594609563), [school grounds](https://www.openstreetmap.org/way/1078517344), [basketball court](https://www.openstreetmap.org/way/1078517343), [larger pitch](https://www.openstreetmap.org/way/123594216), [smaller pitch](https://www.openstreetmap.org/way/575711958), [park](https://www.openstreetmap.org/way/785797257), [playground](https://www.openstreetmap.org/way/785797275) and [parking area](https://www.openstreetmap.org/way/1465279527) use OSM positions. Some lie beyond the central village. |

Marker coordinates are interior points, usually centroids. These are not verified entrances. Display labels describe uses. The mosque has its own mapped outline and an illustrative exterior. No reliable public square or community hall polygon was identified. No photographic reconstruction is claimed. Commercial service nodes, graveyards, private areas and sensitive features are omitted. The compiler uses closed ways for polygons. No additional forest multipolygon intersected this playable window.

## Building outlines and height estimates

There are 893 ordinary exterior footprints and one separately modelled mosque. Of the 893 ordinary outlines, 63 are from OpenStreetMap and 830 are from [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) under [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/). The full license is in assets/map/CDLA-Permissive-2.0.txt. The [Israel source tile](https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName=Israel/quadkey=122112232/part-00088-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz) is dated 2026-02-03. Building detection dates vary.

OSM outlines take precedence. The compiler drops duplicate and tiny fragments. 129 footprints are trimmed to protect road, public-site or neighbouring building clearance. 176 elongated outlines suggest covered agricultural structures. The chosen greenhouse treatment is unverified. The 11 footprints inside the school grounds are represented as school buildings. Every height in this snapshot is estimated. No accepted OSM height or storey values and no positive Microsoft heights were found. Wall materials, exterior details, window placement, trees, vehicles and people are artistic.

### Estimated village layout

The open footprints leave gaps where Sandala is built up. `infill.json` adds 122 houses there. Each one reuses the outline of a surveyed Sandala house, turned to its street, and is marked `estimated`. Their exact positions are not surveyed and nothing was traced. `world.json` is unchanged. `node tools/complete_village.mjs` rebuilds the file.

`villagePlan.js` divides the farmland into long narrow strips. Strip bearings, olive rows and ploughed soil follow general visual observation of the village. The wall, gates, fence, canopy and trees of the cemetery by the east road follow the owner's film. Its depth and its graves are estimated. Crops follow the local Sentinel greenness where it is conclusive. Individual field boundaries are invented. Four short street links, `s1` to `s4`, close gaps in the OpenStreetMap network and are marked `estimated`.

## Terrain and planting

[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), SRTM and GMTED2010 data courtesy of the U.S. Geological Survey. See [source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) and the [Skadi N32E035 elevation tile](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N32/N32E035.hgt.gz). The cached tile carries no precise local acquisition date. One arcsecond of sampling corresponds to about 26 × 31 m here. Bilinear resampling to 25 m spacing and a 36 m Gaussian filter limit noise, roof returns and abrupt grade changes. Actual vertical accuracy varies. Kerbs, cuttings, drainage and individual road elevations need field verification.

The raw interpolated centre height is 126.70 m and the smoothed reference is 125.99 m. The core grid ranges from −56.74 to +156.81 m relative to that reference. Maximum estimated centre-line grade is 16.57% with samples at most 5 m apart. The 125 m horizon grid agrees at all 1,089 shared samples.

Contains modified Copernicus Sentinel data 2025. [Sentinel-2 L2A](https://registry.opendata.aws/sentinel-2-l2a-cogs/) scenes from [15 March](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36SYB_20250315_0_L2A) and [24 May](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36SYB_20250524_0_L2A) supply 401 × 401 vegetation samples at 10 m intervals. They do not identify individual trees, crop species or irrigation lines. Seasonal colours are visual presets.

## Validation and missing information

The developer tests compare road geometry, building outlines, land use, site anchors and elevations with the local sources. They also check coordinate round trips, the playable boundary, road intersections, spawn clearance and agreement between geographic and game coordinates. No building intersects the configured road widths. The nearest ordinary footprint is 3.75 m from spawn. Machine-readable results are stored in report.json.

Better fidelity requires updated licensed building polygons, surveyed street widths and surface types, finer bare-earth elevation samples, confirmed public entrances and surveyed roof heights. Public exterior photos from several angles with reuse permission and one known dimension per landmark would support model replacement. Avoid residents, addresses, vehicle plates, private interiors and restricted sites.

## Village shops and entrances

See the nine shop stops in `stops.md` in the map credits and the in-game Shops tab. The records in `shopfronts.json` include five approximate location codes, two positions supplied by the project owner, and one provisional location for Piano Cafe. The nursery uses the separate Overture point. The facades, storefront illustrations, traffic sounds and delivery activities are original simulations. The streets follow the separate OSM network.

The explorer fetches temperature, cloud cover, precipitation, WMO code and wind for the fixed village coordinates from [Open-Meteo](https://open-meteo.com/en/docs). Conditions are model estimates. The local clock uses Asia/Jerusalem. Solar motion follows the [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/calcdetails.html) and prayer times use the [Muslim World League convention](https://praytimes.org/docs/calculation). These calculations do not include mosque-specific offsets. The audio credit is in `credits/adhan.md`.
