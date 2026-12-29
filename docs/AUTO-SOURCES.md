# Israeli cars and light mobility

The 29 December 2026 snapshot in [marketAuto.js](../marketAuto.js) contains 32 cars from 31 makes, one pedal bicycle, one electric bicycle and one electric kick scooter. Each row has its own price URL. A separate `specUrl` records an additional specification sheet where needed. All prices and specs are stored locally.

The source field records a published Israeli list price for the trim. Twenty-one prices come from a manufacturer, importer or retailer and fourteen from Israeli motoring publications Auto and Carzone. Prices use regular shekel retail amounts including VAT, before first-year licensing. Membership discounts, short-term sale prices, finance payments and Eilat-specific prices are excluded. The quoted price does not guarantee dealer stock, delivery dates, street legality, insurance or availability of a matching model in the game.

## Playable entries

| Vehicle | Published ₪ | Price and specification sources |
| --- | ---: | --- |
| Vision Impulse 27.5 | 950 | [Rosen & Meents](https://www.rosen-meents.co.il/index.php?cs=12904&dir=site&op=item&page=catalog) |
| Rainbow Venice 48 V | 5,200 | [Rosen & Meents](https://www.rosen-meents.co.il/אופניים-חשמליים-20-שלדה-נמוכה-מתקפלים-RAINBOW-VENICE-48V) |
| Xiaomi Electric Scooter 6 Lite | 1,890 | [Xiaomi Israel](https://www.mi-il.co.il/product/xiaomi-electric-scooter-6-lite) |
| Kia Picanto 1.0 LX Plus AMT | 99,900 | [Kia Israel](https://kia-israel.co.il/רכב/פיקנטו-החדשה), [specifications](https://kia-israel.co.il/catalog/mifrat-picanto.pdf), [Auto cross-check](https://www.auto.co.il/cars/kia/picanto/2026/10-lx-plus/) |
| Toyota Corolla Sedan 1.8 Hybrid | 159,990 | [Toyota Israel](https://www.toyota.co.il/new-cars/corolla-sedan), [specifications](https://media.union-motors.co.il/data/Brand/toyota/docs/catalogs/CorollaSedan.pdf) |
| Toyota Proace Medium 2.2 | 278,990 | [Toyota Israel](https://www.toyota.co.il/new-cars/proace), [specifications](https://media.union-motors.co.il/data/Brand/toyota/docs/catalogs/Proace.pdf) |
| BYD Atto 3 EVO Design 2x4 | 154,990 | [Auto Israel](https://www.auto.co.il/cars/byd/atto-3/2026/evo-design-2x4/), [Autopedia cross-check](https://www.autopedia.co.il/pricelist/byd-atto-3), [BYD range announcement](https://media.byd.com/byd-atto-3-519491/?lang=eng) |

Other cars have no playable shape assigned. Their entries support research and comparison. All seven playable shapes use original game art. Names identify price and specification references and do not imply official visual replicas, affiliation or endorsement.

## Interpretation

- Missing model years stay null, including all three small vehicles, the Proace and the Mercedes-Benz. The Corolla page explicitly labels its new model 2027. Model-year labels on publication pages refer to the listed model, independent of the date checked.
- Horsepower follows the local source, including published combined hybrid output. Torque in kgf·m is converted to N·m with a factor of 9.80665 and rounded. The Venice battery capacity is 48 V × 10.4 Ah. Its rated range is 20–40 km. The Proace payload includes the driver and its seat count uses the three-seat configuration. Published ranges, accelerations and charging data apply to the test conditions of the sources.
- The Lamborghini price is for the **Premium Hybrid** line. The SE line had inconsistent price snapshots and is omitted. The Ferrari price is for the standard GTB, excluding Speciale. Tesla uses [an Israeli retail quote](https://www.auto.co.il/cars/tesla/model-3/2026/standard-2x4/) because the configurator can display a pre-tax amount.
- Vehicle wear, depreciation, fictional listings and driving parameters are game calculations. They are not dealer offers or appraisals. When refreshing a record, compare the exact trim and model year, preserve its stable key, update the relevant source URL and change the verification date for the reviewed row only. Do not advance the entire batch date unless all rows were reviewed again.
