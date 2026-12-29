# Sandala · صندلة · סנדלה

This report describes the geographic exploration area in dataset 1.0.0. All geographic layers are bundled locally. The earlier village mode, its game services, the mountain trail and closed courses have separate art and game layouts. They do not establish the location of any real service or road.

## Scope and coordinate system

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
| Directions | 25 clipped ways carry one-way travel, including six arcs forming four roundabouts. Navigation follows the tagged directions and the implied direction of roundabouts. An unmeasured one-way approach uses up to 4.45 m and a roundabout up to 6.1 m. Original building setbacks remain unchanged. |
| Agricultural tracks | 37 segments, 15.844 km. Surface tags are incomplete. The dirt and gravel split is an artistic estimate. Widths are class defaults as no local numeric widths were supplied. |
| Connectivity | 123 lines share one graph of 32.677 km. A 758.87 m [track](https://www.openstreetmap.org/way/414383590) is separated by 12.31 m. A 7.31 m [edge stub](https://www.openstreetmap.org/way/785773624) is separated by 54.80 m. No connectors have been invented. |
| Vehicle navigation | Removing pedestrian paths leaves 32.112 km of roads. The network connected to spawn spans 31.346 km. All 855 of its vertices support outward and return routes under the compiled one-way rules. Five vertices lie on the disconnected segments. |
| Within the mapped place boundary | The boundary encloses 7.485 km of road and path centre lines and 418 ordinary building centroids. Nine inbound vehicle crossings were derived from intersections with this boundary. Their positions and compass sectors describe the map. Official entrances, road signs and local names remain unverified. |
| Land use | 32 clipped polygons including 13 farmland pieces covering about 4.24 km², 3 forest pieces, 5 scrub pieces and public recreation areas. Some polygons overlap. Field edges represent mapped land use, not precise parcel lines. |
| Markers | Eight public site polygons. The [mosque](https://www.openstreetmap.org/way/1594609563), [school grounds](https://www.openstreetmap.org/way/1078517344), [basketball court](https://www.openstreetmap.org/way/1078517343), [larger pitch](https://www.openstreetmap.org/way/123594216), [smaller pitch](https://www.openstreetmap.org/way/575711958), [park](https://www.openstreetmap.org/way/785797257), [playground](https://www.openstreetmap.org/way/785797275) and [parking area](https://www.openstreetmap.org/way/1465279527) use OSM positions. Some lie beyond the central village. |

Marker coordinates are interior points, usually centroids. These are not verified entrances. Display labels describe uses. The mosque has its own mapped outline and an illustrative exterior. No reliable public square or community hall polygon was identified. No photographic reconstruction is claimed. Commercial service nodes, graveyards, private areas and sensitive features are omitted. The compiler uses closed ways for polygons. No additional forest multipolygon intersected this playable window.

## Building outlines and height estimates

There are 893 ordinary exterior footprints and one separately modelled mosque. Of the 893 ordinary outlines, 63 are from OpenStreetMap and 830 are from [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) under [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/). The full license is in assets/map/CDLA-Permissive-2.0.txt. The [Israel source tile](https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName=Israel/quadkey=122112232/part-00088-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz) is dated 2026-02-03. Building detection dates vary.

OSM outlines take precedence. The compiler drops duplicate and tiny fragments. 129 footprints are trimmed to protect road, public-site or neighbouring building clearance. 176 elongated outlines suggest covered agricultural structures. The chosen greenhouse treatment is unverified. The 11 footprints inside the school grounds are represented as school buildings. Every height in this snapshot is estimated. No accepted OSM height or storey values and no positive Microsoft heights were found. Wall materials, exterior details, window placement, trees, vehicles and people are artistic.

## Terrain and planting

[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), SRTM and GMTED2010 data courtesy of the U.S. Geological Survey. See [source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) and the [Skadi N32E035 elevation tile](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N32/N32E035.hgt.gz). The cached tile carries no precise local acquisition date. One arcsecond of sampling corresponds to about 26 × 31 m here. Bilinear resampling to 25 m spacing and a 36 m Gaussian filter limit noise, roof returns and abrupt grade changes. Actual vertical accuracy varies. Kerbs, cuttings, drainage and individual road elevations need field verification.

The raw interpolated centre height is 126.70 m and the smoothed reference is 125.99 m. The core grid ranges from −56.74 to +156.81 m relative to that reference. Maximum estimated centre-line grade is 16.57% with samples at most 5 m apart. The 125 m horizon grid agrees at all 1,089 shared samples.

Contains modified Copernicus Sentinel data 2025. [Sentinel-2 L2A](https://registry.opendata.aws/sentinel-2-l2a-cogs/) scenes from [15 March](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36SYB_20250315_0_L2A) and [24 May](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36SYB_20250524_0_L2A) supply 401 × 401 vegetation samples at 10 m intervals. They do not identify individual trees, crop species or irrigation lines. Seasonal colours are visual presets.

## Validation and missing information

The developer tests compare road geometry, building outlines, land use, site anchors and elevations with the local sources. They also check coordinate round trips, the playable boundary, road intersections, spawn clearance and agreement between geographic and game coordinates. No ordinary building footprint intersects a configured road width. The nearest ordinary footprint is 3.75 m from spawn. Machine-readable results are stored in [report.json](report.json).

| Comparison with cached inputs | Result and interpretation |
| --- | --- |
| OSM geometry | All 124 source highway ways with at least 0.5 m inside the play area were represented. All 149 shared positions match common OSM node IDs. Maximum observed displacement of clipped lines due to rounding was 0.0166 m. Only 12 ways specify a surface and none specify a numeric width. Streets missing from the source would also be missing here. |
| Local scale | Across 921 consecutive road vertex pairs at least one metre apart, the largest relative difference between game length and a WGS84 chord at zero altitude was 0.06667%. This calculation includes geographic coordinate rounding. |
| Footprints | After clearance adjustments, accepted outlines retained 99.33% of their OSM source area and 99.24% of their Microsoft source area. These figures exclude rejected or duplicate candidates. They cannot measure the percentage of real buildings detected. |
| Terrain | Across all 25,921 core nodes the smoothed surface differs from the raw interpolated DEM by 0.635 m on average in absolute terms, with a maximum of 7.043 m. These figures measure processing changes. Surveyed ground-level accuracy remains unknown. |
| Seasonal sampling | The two vegetation grids each contain 160,801 valid samples. The developer check reproduced the derived indices and brightness from the six locally cached sampled bands. |

Better fidelity requires updated licensed building polygons, surveyed street widths and surface types, finer bare-earth elevation samples, confirmed public entrances and surveyed roof heights. Public exterior photos from several angles with reuse permission and one known dimension per landmark would support model replacement. Avoid residents, addresses, vehicle plates, private interiors and restricted sites.
