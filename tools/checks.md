# Local checks

`npm run test:district` includes the seasonal row and irrigation checks, road and junction tests, WebGL views, world traversal and `tools/test_entries.mjs`. The last script opens the full map from pause, checks nine accessible road crossings, cycles three mini-map scales and checks touch access at six viewport sizes. Run it against a fresh portable build. Verify the Blender overlay separately as described in [the pipeline guide](geodata/README.md).

Run `npm run test:shops` after building. Chrome loads the portable version offline, opens a storefront, accepts an order, checks that cancellation pays nothing, switches between shops and mapped sites and checks landscape navigation. `node --test tools/test_wayfinding.mjs` also traverses the directed roundabouts and checks the approaches and delivery paths for all 26 shops.

Run `npm run test:touch` against the portable build for the rotation dialog, denied device locks, input release, local pause, map restoration and multi-touch riding. Test native orientation locking separately on a phone. Run `node tools/test_local_places.mjs` to check the twelve community map points, safe stops, road clearance, map selection, navigation and offline views. Run `node --test tools/test_greenhouses.mjs` to check agricultural roof geometry.

After building, run `npm run test:district` for metric routing, grade and collision checks, terrain and habitat rendering in Vite, and offline Chrome play including mobile map layouts. `npm run bench:district` records main-canvas render submissions during throttle input. Keep other GPU work idle when comparing measurements. `npm run test:offline` shuts down the temporary HTTP server before opening the exploration layers. The geographic source and developer edit checks are in [the rebuild guide](geodata/README.md).

Use a current Node.js 24 release and install the locked dependencies with `npm ci`. The linters are development dependencies and add no code to the game.

- `npm run lint` applies the ESLint recommended rules to the root JavaScript modules and MJS test and build scripts. Generated builds, assets and local testing scratch files are excluded.
- `npm run typecheck` runs TypeScript in JavaScript checking mode, with no emitted files. The explicit scope in `tsconfig.json` covers circuits, competition, career, controls, physics, equipment, persistence, the garage, graphics settings, race camera, track environment, localization, and the offline registration module. This is an incremental check with inferred types and selected JSDoc contracts. It does not cover the entire legacy renderer, the main application shell, or third-party declarations.
- `npm run test:storage` exercises migration, recovery, malformed values, blocked browser storage, downgrade prevention, upgrade effects and wheel materials in memory. The Node test never changes the player's browser storage.
- `npm run test:simulation` covers the circuits, storage, progressive controls, cornering, stopping distances, jumps, replay, wheel travel, suspension and camera on Node.
- `npm run test:ride` checks the synthesized engine, road sounds and rendered motorcycle poses in a local Chrome session.
- After building, `npm run test:touch` checks button sizes and spacing, multi-touch steering, acceleration, and input release in exploration, classic and racing modes using Chrome touch emulation.
- After building, `node tools/test_jump.mjs` starts the portable game offline with a temporary save, rides the first Dune jump, reads the live instruments and then brakes to rest. It writes tools/dune-flight.jpg.

- `npm run test:season` runs the new collection, presentation, event menu and highlight checks with Chrome.
- After building, `npm run test:tour` drives a championship stage, checks saved stars and locked stages after reload, checks tuning and rider models, then measures village, shops and mountain geometry budgets with Chrome. The touch viewport uses a desktop GPU. `node tools/test_budget.mjs` repeats just that measurement. The optional `--baseline` argument requires a local copy of the previous build at `.local-tools/v5.0-standalone.html`.
- `npm run test:rooms` runs the private room tests and two local browser clients against a current dist build. It opens only temporary loopback ports.

The HUD, private room client and preferences form are also included in type checking. Use browser playtests and a visual inspection for rendered scenes and touch controls. Static analysis cannot measure frame time or show whether the bike fits inside the preview.
