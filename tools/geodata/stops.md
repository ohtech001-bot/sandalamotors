# Community destinations

The datasets have separate sources. The game loads local assets. Opening an external reference in the atlas requires a network connection.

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

## Business references

The atlas links to individual public Google Maps listings. Five pins use the centre of a ten-character Open Location Code cell, approximately 12 by 14 metres at this latitude. The nursery keeps the independent Overture point, about 1.4 metres from the centre of its reference cell. The game places a separate marker on the connected road for directions. A building side or a freestanding stall in `shopfronts.json` is a visual placement choice. These records do not establish current trading status, exact addresses, entrances or the identity of any resident.

| Place | Location code | Basis of the illustration |
| --- | --- | --- |
| [سوبر ماركت أبناء مصطفى قاسم](https://www.google.com/maps?cid=13267553132395059361) | 8G4QG8CF+R3 | The grocery sign on the historical canopy informed this display. The business name may have changed. |
| [سوبر ماركت الريم](https://www.google.com/maps?cid=13286553343038050703) | 8G4QG8FF+PW | Approximate wall and original display. |
| [سوبرماركت وخضار مهند العمري](https://www.google.com/maps?cid=13122282426435700335) | 8G4QG8CF+2P | Original freestanding produce stall. |
| [ملحمة العمري](https://www.google.com/maps?cid=15899336550278451788) | 8G4QG8CC+GG | Source cell retained. Owner correction places the atlas marker and counter on the opposite side of the same street. |
| [مغسلة القرية](https://www.google.com/maps?cid=1969044598442172997) | 8G4QG8CF+QC | Arabic translation of רחיצת הכפר. Original shallow facade. |
| [مشتل أزهار المرج](https://www.google.com/maps?cid=12805995297172921238) | 8G4QG8G9+5X | Roadside nursery display, see the Overture record above. |
| [ليوان كافيه](https://www.google.com/maps/search/?api=1&query=32.520325,35.323380) | 32.520325, 35.323380 | Owner-supplied pin overrides the centre of the public listing cell. |
| [بيتسا البلد](https://www.google.com/maps/search/?api=1&query=32.521061,35.325188) | 32.521061, 35.325188 | Owner-supplied pin. |
| بيانو كافيه | Entrance junction 2 | Owner direction and drive video 03:25–03:28. Right immediately after the left turn. The door location is approximate. |

The graphics, signs and window contents are original drawings. No Google map tiles, photographs, logos or 3D meshes are bundled. Delivery routes, rewards and parcels are simulated gameplay.
