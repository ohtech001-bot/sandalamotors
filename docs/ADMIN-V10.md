# Sandala Life vehicle catalog

The editor is a local Node CLI. It runs outside the game and uses no network or real payments. Use the project's Node environment from the repository root.

## Review and update a quote

1. Run `node tools/market_admin.mjs validate`. The report lists reference vehicles without models. Missing runtime bindings or invalid data fail validation.
2. Run `node tools/market_admin.mjs export review.json`. The output path must be unused. Work on the JSON copy in your editor.
3. Edit the relevant rows in `vehicles`. Preserve `schema`, `version` and the complete set of immutable `key`, `kind`, `playable` and `currency` values. Keep these stable across source releases because existing saves use the keys.
4. Run `node tools/market_admin.mjs validate review.json`. Check each price and specification manually against the linked authorized source. The validator checks structure, bounds and date format. It cannot verify the statements in the source.
5. Run `node tools/market_admin.mjs import review.json`. A successful import stages a sparse override in a temporary sibling and replaces `marketConfig.json` with an incremented revision. Review `git diff -- marketConfig.json` and start subsequent edits from a fresh export.
6. Run `node --test tools/test_admin.mjs`, `node tools/test_market_models.mjs`, and `npm run build`. Inspect the vehicle in the showroom and test its road behaviour in a disposable save.

## Market fields

- Enter `make`, `model`, `trim`, `year`, `category`, `dealer` and optional `notes` as plain values. A null trim or year means unknown. The combination of make, model, trim and year must be unique.
- Use an integer `price` in virtual ILS. For absent evidence use `confidence: "unknown"` and a null price. `verified` and `historical` require an HTTPS `url` and `checked` date in YYYY-MM-DD. Use `estimate` for simulation estimates.
- `status` accepts `listed`, `historical`, `discontinued` or `unknown`. The classification options are `retail`, `historical`, `reference`, `legacy`, `fictional`, `discontinued` and `estimate`. The retail label and `used: true` require both verified confidence and listed status. The game derives used offers and their depreciation.
- Put measured facts in `specs`, with `specUrl` for a separate specification source. Leave unreported facts null. Torque is in Nm, mass in kg, power in hp or kW as indicated by the key, maximum speed in km/h and wheelbase in mm. Nested profiles are stored as complete objects.

## Art and simulation

- Keep playable vehicles connected to a known procedural `shape` or a stable motorcycle renderer key such as `motorcycle:0`. The seven vehicle shape IDs are `compact`, `sedan`, `van`, `ev`, `bicycle`, `ebike` and `kick`. If changing a shape, update the associated procedural asset and physics together. These are locally modelled interpretations. No source CAD or manufacturer affiliation is implied.
- `asset` may also record a licensed binary GLB 2.0 file under `assets/`. Texture references accept local KTX2, PNG, WebP and JPEG files. The CLI checks path containment and file presence, plus GLB headers. It does not import geometry into the live renderer. New model and texture bindings still require renderer integration and license review. Reference-only rows remain unavailable to drive.
- `physics` describes gameplay. Its top speed is in m/s, wheelbase in metres and mass in kg. `sound` stores pitch, with zero allowed for non-motorized vehicles. `damage.scale` is a positive simulation multiplier. Playable keys, dealer placement and enabled renderer families are maintained in the game source. Metadata edits alone cannot add locations or create playable assets.
- To add or remove a vehicle, review `marketAuto.js`, `marketMoto.js`, `catalog.js`, `fleet.js` and the asset bindings together. Never renumber legacy motorcycles. Review any pending overrides before changing source keys.

