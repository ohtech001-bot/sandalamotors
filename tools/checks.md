# Local checks

Run `node --test tools/test_street_margins.mjs tools/test_traffic_calming.mjs tools/test_residential.mjs` to check street clearance, vehicle bounds, the six continuous tour legs, yard collision and the match between hump meshes and wheel height. After building, use `node tools/test_street_ride.mjs` to exercise starting and cancelling the new tour, street and store views, rain, and walking on a small landscape screen. `node tools/test_district_perf.mjs --streets` measures WebGL submissions during the first straight in Marj Ibn Amer, with either desktop controls or emulated touch on the same GPU. It does not benchmark a physical phone.

Run `npm run test:orders` after building. The unit tests cover pickup and delivery at mapped stops, timeouts, two-stop jobs, interrupted handoffs, fare calculation and persisted totals. The Chrome test checks the board at several landscape sizes, selection, cancellation, paused timers, classic orders, the pizza counter, wheelies and nitro.

Run `npm run test:rendering` for the bike surfaces, rider pose, flock and lighting tests. The browser checks compare rendered pixels during travel, after a camera cut and with blur disabled. They also check WebGL errors and render-target disposal. Use `node tools/test_district_perf.mjs --high` to sample the high preset at the same drawing-buffer size as the default run.

Run `npm run test:effects` for the suspension probes, two-bone solver, fabric constraints, weather volume, fracture cells, GPU particle buffers, reflection clipping, trail relief, normal maps and mapped props. After a fresh build, `npm run test:effects:web` renders the four weather presets, checks GPU cleanup, and opens the portable game offline to inspect the mirror pass, shelters and a delivery. Use `node tools/test_shop_windows.mjs` for the separate material check. Run `npm run test:touch` for landscape enforcement, map preservation and multi-touch release. Test native lock support on physical devices separately.

To measure the same ride in rain, run `node tools/test_district_perf.mjs --rain`. WebGL draw submissions during a short sample on a desktop GPU cannot establish sustained frame rates on a phone.

After building, run `npm run test:district` for metric routing, grade and collision checks, terrain and habitat rendering in Vite, and offline Chrome play including mobile map layouts. `npm run bench:district` records main-canvas render submissions during throttle input. Keep other GPU work idle when comparing measurements. `npm run test:offline` shuts down the temporary HTTP server before opening the exploration layers. The geographic source and developer edit checks are in [the rebuild guide](geodata/README.md).

Run `npm run test:village` after building to exercise dismounts, walking, remounting, prayer playback, calendar boundaries and deterministic weather. Use `node tools/test_village_life.mjs --online` to check the public forecast separately.

The district suite checks directed route costs, legal same-edge detours, circular islands, traffic and both entry signs. The frontage test samples the inbound riding lane every half metre for obstructions. The approach test covers nine mapped crossings, map scale and guidance in landscape. `npm run typecheck` also covers road materials, entry scenery, lane selection, the bike mesh generators, rider armour, animated drive and trim.

Run `node --test tools/test_shop_sites.mjs tools/test_street_life.mjs` for the nine market stops, the two owner-supplied pins, the provisional cafe, routed legs and pavement clearances. `node tools/test_market_ride.mjs` checks the portable build offline in Chrome, including external reference targets without opening any of them. `node tools/test_district_audio.mjs` compares the stereo channels, weather response and mute / re-entry using the browser audio graph.

Use `npm run test:buildings` to check the Blender layout against the current survey, render three entrances and three balcony styles, take street and corner views and verify GPU resource release. If a footprint or entrance changes, regenerate the scene and run the [native Blender read-back check](geodata/README.md#detailed-houses) before updating the web bundle.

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
