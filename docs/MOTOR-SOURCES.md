# Motorcycle price snapshot, 29 December 2026

[marketMoto.js](../marketMoto.js) holds the offline source records. Each
priced entry carries its Israeli price page in `url` and the inspection date
in `checked`. A separate `specUrl`, when present, documents extra technical
details. International fact sheets provide reference specifications only.
They cannot establish Israeli availability, price or local homologation.

## Reading the snapshot

* `verified` and `listed` denote a publicly quoted Israeli list price on
  the cited page. This is a point-in-time reference. Stock, licensing and
  dealer participation are outside the simulation. The game has no real
  sales or manufacturer affiliations.
* `historical` covers the older [Yamaha price file](https://www.yamaha-motor.co.il/spare-parts)
  and dated 2024 Ofer Avnir entries. Older prices are rounded to whole
  shekels. Absence from a current product list does not establish that
  production ceased.
* `unknown` leaves the Israeli retail price empty. Some of these records
  have manufacturer specifications. A legacy game's fallback value is
  separate from the retail field.
* The year is the reference model generation if specified in a product
  description, model code or matched data sheet. A missing year means the
  source did not reliably distinguish the model year. Dealers may offer
  different production years or optional equipment at the same price.
* Supplied power is the source's nominal horsepower, including metric PS.
  Torque in kgf·m is multiplied by 9.80665. Manufacturer efficiency in km/L
  becomes 100 divided by that figure in L/100 km. Dry and unfueled masses
  use separate fields. Performance targets in the simulation are separate.

## Pricing conventions

* Yamaha, Kawasaki and SYM use the published standard starting prices
  before temporary discounts or pre-registered fleet deals.
* Honda uses each individual model page. The price includes VAT, its
  stated first-year fee and the listed processing charge. The DCT option
  on the Gold Wing is included. No December campaign discount was applied.
* BMW Motorrad includes the first-year fee for the listed 3 Black package.
  Ducati's starting price excludes registration as stated in its quote.
  Other dealers use their own published basis. These are sticker prices
  and do not attempt to normalize dealer fees.
* The [KTM listings](https://ktmisrael.co.il/collections/אופנועים-ktm)
  and Ofer Avnir offers use the regular price where a discount is shown.
  The GasGas page explicitly identifies model year 2025 despite its URL.
* A Range dealer list price is used for [Hayabusa](https://www.range.co.il/motorcycles/suzuki/suzuki-gsx-1300-hayabusa/).
  The Indian Scout Sixty Classic reference comes from Israeli launch
  coverage in Over-Drive. These are secondary sources. Monthly finance
  figures are excluded.

## Maintenance

Review the linked page manually for the same year and trim before
updating. Keep the persistent `bikeId` aligned with [data.js](../data.js).
Leave a catalog-only record unlinked until a playable asset is available.
Move outdated quotes into the historical group or clear unavailable
fields. Refresh the date only for rows inspected in the new review.
Used listings, simulated wear and resale values are calculated separately
in [catalog.js](../catalog.js).
