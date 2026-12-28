# Community destinations

The two datasets have separate source licenses. The runtime reads local copies and never contacts a directory.

## Bus platforms

[stops.json](../../assets/geodata/stops.json) contains public stop positions and original Arabic, Hebrew and English labels. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The Overpass response dated 2026-12-27T13:52:51Z used the following query.

```
[out:json][timeout:12];
node["highway"="bus_stop"]["public_transport"="platform"](32.5160,35.3140,32.5290,35.3325);
out body;
```

Of the 15 returned nodes we retained the same eleven village platforms as in the earlier map. Exclude the four crossroad records numbered 1803053634, 1803057103, 12172501403 and 12172506802. A source ID such as [n5210707634](https://www.openstreetmap.org/node/5210707634) records the OSM node number. Preserve independent points with matching labels. Convert to local metres using `world.json` origin, X east, Z south, rounding to 0.01 m. Inspect later changes before releasing updated locations.

## Nursery

[commerce.json](../../assets/geodata/commerce.json) restores the earlier [Overture Places](https://docs.overturemaps.org/guides/places/) record from release 2026-12-16.0, GERS 1d63736d-61ea-4450-8730-a0adffd662b1, source Meta dated 2026-12-07. [CDLA Permissive 2.0](../../assets/map/CDLA-Permissive-2.0.txt) is also embedded in this layer. The Arabic name and village were previously checked against [B144](https://www.b144.co.il/b144_sip/481404134470675D4E120C134672655940/) and [Easy](https://easy.co.il/page/26161615). The English name is a translation.

The nursery pin is approximately 36 metres from the road centre line. Neither a current operating status nor the exact entrance, facade or inventory is established. The display and all bus shelter geometry are original game interpretations. The renderer retains the map pin and locates props separately on a clear roadside strip. These points have no affiliation with real businesses and do not provide sales or deliveries.
