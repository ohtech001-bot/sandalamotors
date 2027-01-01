# Sandala Motors | single-player development log

## Initial audit, v3.3

The working copy contains local additions over 96f3775. The reference is the actual working tree. A 73-file source and playable snapshot is in .local-tools/v3.3-rollback.zip (SHA-256 50b1da8bb6f7a3252f9beb71a278d51a85055071ec8b382da8d65794aa412e69). Extract to a separate directory for comparison. Preserve the original browser's localStorage before changing versions.

The Vite 8 / Three.js 0.188 app uses one WebGL world, interior scenes, a separate garage canvas, DOM menus, Web Audio effects, client-side progress and a single-file offline build. Blender and geographic sources are preprocessed assets. The home, seller, gear, dismount, hospital, delivery and village scenes are valuable existing flows. Keep the current stack and use a separate closed-course scene sharing the main WebGL context. Reuse the licensed models, gear and saves.

Baseline on this machine with Chrome and ANGLE GTX 1660 Ti at 960 × 540, stationary in the village, 28 animation callbacks after warm-up, 94.3 callbacks/s and approximately 212 MB reported JS heap. This is a short desktop sample, not a mobile frame rate or GPU memory measurement. Prior local tests covered home, purchase, driving and rescue. Node 24.14.1 is available. The original package has no configured type or lint commands.

Issues found include variable simulation substeps, nearest-point gate scoring, clock-scripted rivals, road corrections tied to render state, many repeated collision scans, a fixed 3072 shadow target, unvalidated save merging, instant camera cuts and no career. The three detailed Yamaha meshes and category bodies are shared across the catalogue. No factory scan fidelity assumed.

## Ordered integration and acceptance

1. BASE — retain the playable offline reference, record baseline and test ten home viewports.
2. RIDE — fixed simulation, analog controls, drive modes, interpolation, recovery and cameras. Check determinism and control bounds.
3. TRACK — build an enclosed venue first. Check surface contact, shading, course projection and spawn points visually.
4. RACE — steering AI, ordered gates, race clock, minimap, pause, results. Test a full run, backwards crossing, shortcut, reset and repeat settlement.
5. SAVE — use versioned storage. Retain previous ownership. Verify broken data, upgrades, economy and chapter unlocks.
6. EVENTS — add track varieties, time trials with local ghosts, championships, stunts and distance riding. Verify distinct paths, surfaces and skill rewards.
7. WEB — test audio, touch, offline, graphics limits and release archive. Re-run full village regression. Record measured limitations separately.
8. NETWORK — deferred. Private rooms would need an approved authoritative backend with separate safety, reconnect and synchronization testing. No public matchmaking, chat, spending or simulated online play.

Build checkpoints are local only. The original standalone file remains available in the rollback archive. No deployment or network account is required.

## Local release 4.0

The village and the race shell share the renderer, inputs, motorcycle factory, saved equipment and fixed 10 ms physics steps. The closed courses have no civilian traffic. Controls send the same normalized commands to both players and competitors. Three.js remains responsible for drawing. The lightweight tyre, suspension and collision solver lives in dynamics.js and competition.js. Storage keeps existing model indices, retains the original unversioned data on migration and mirrors successful writes. The new circuits, audience, layout previews and effects are generated locally.

Verification in Chrome used temporary browser profiles. The original account and browser data were never required.

- Physics and persistence checks exercise all six venues, the village loop, 36 distance variants, all four cups, gate order, reverse crossing, wrong-way jumps, stalled rivals, awards, upgrades and recovery. Input tests use synthetic orientation and gamepad readings.
- The trial test raced a 30.42 s lap, reloaded, braked to separate the riders and observed the saved ghost's shader colour in the second run. The slower finish preserved the previous record. The first two actual championship rounds unlocked Kestrel 650 and the suit. Simulation tests continue through all four cups.
- The web build cached 44 resources on a scoped localhost path. After stopping the HTTP server and setting Chromium offline, the test drove in the village and launched a quick race in a fresh tab. Chrome reported no installation eligibility errors.
- Chrome's WebGL context-loss extension forced a rendering interruption. The race paused, the context recovered and the rider accelerated again. Locale switching, engine and effects volume, focus loss and restoration from an intentionally corrupted primary save were exercised in the same disposable profile.
- The main menu was checked in 10 viewports, including 320 × 568 and 568 × 320. Chrome touch emulation covered the two-finger controls, rotation, gear and showroom. Physical Android and iOS devices, real controllers, haptics and an installed home-screen app have not been tested.
- A separate 1280 × 720 Chrome run on the GTX 1660 Ti measured 1,442 WebGL submission frames in 10.007 s during the Falcon race on High. Mean 144 submissions/s, 95th-percentile interval 7.1 ms, about 75 draw calls per frame and 77.7 MiB JS heap at the sample. This is a short rendering submission sample. It cannot measure physical display refresh, GPU memory, heat throttling or long-session stability. The original village measurement uses a different workload and resolution.

## Local release 4.1

The solo village and circuit modes now share gradual controls, a longitudinal and lateral grip budget, independent signed wheel travel, a damped spring per axle, and a free-flight step using 9.81 m/s². Wet asphalt, loose dirt and sand have distinct tuning. Rebound depends on normal approach speed and pitch. Rider lean is separate from chassis lean. The detailed GLBs share merged surfaces and use weighted vertex motion for the suspension. This is an approximate handling model with fitted bike dimensions and grip values. There is no measured tyre curve for each machine.

At 100 Hz from 25 m/s on level ground with stock bike 0, full braking, no steering and simulation enabled, the measured stops were 25.17 m on dry asphalt, 29.92 m on wet asphalt and 36.73 m on sand. These are in-game distances with no human reaction time. An assisted solo lap in both handling modes cleared three jumps in Dune Rally. A separate offline Chrome run on the YZ450F registered 1.2 seconds of flight on the first jump and a neutral gear after braking to zero.

The instrument cluster uses a shared 24-segment tachometer and digital speed, gear and rpm. Both chase cameras respond to distance, speed and touchdown, respecting the shake and reduced motion settings. The engine uses load, gearing and road speed, with a separate electric voice. Sound checks use Web Audio output analysis in Chrome. The saved game format remains version 4.

## Local release 5.0

- F1, collection. IDs 138 through 149 are appended to the existing inventory. The Works selector, garage and race picker reference the same bikes and the saved tuning dictionaries. The save schema remains at version 4 with an additive escape count and a new cycle weather key. Verify with test_fleet, test_fleet_ui and the storage suite.
- G1, activities. Ten event entries include shortcuts to a matching personal ghost, the actual daily objective and a time-limited pursuit on fictional closed circuits. The pursuit uses two moving patrols under the shared dynamics solver. Low, medium and high difficulty require 4, 3 and 2.3 seconds of cumulative pressure to catch a rider, with decay outside a seven-metre radius. Winning requires twelve ordered gates. Replaying an event cannot pay twice. Test with test_pursuit, test_new_events and test_modes.
- V1, rendering. Frame-time based wake, tyre marks, pacing, rain and animated crowd effects run in the track renderer. There is one five-second highlight in memory, plus the rolling clip. Both include the actual AI rider poses. Sunrise and sunset are a 50-second selectable cycle outside the night city. Test with test_atmosphere and test_performance.
- N1, network. An optional same-origin Node HTTP server runs a fixed-step race from validated input samples. Shared modules keep track geometry and physics identical across clients. Only this server decides finish order. Invitations, generated aliases, last input, roster and reconnection credentials expire in memory. Local currency and career data never enter this service. Stock bikes are an honour-system choice, with no ownership verification or rewards in friend races. The room client polls at up to 20 Hz and interpolates snapshots. Test with test_rooms and test_friends. The setup and operating limits are in tools/rooms.md. No external hosting, accounts or storage were provisioned.

Keep the previous portable build and source snapshot for rollback. Replacing the assets must preserve the player's origin and local storage. The game remains usable in solo mode without the room service.

## Local release 5.1

- The shared solver now tracks transient countersteer, yaw, braking load and progressive slip. Test assisted and unassisted behavior with the grip, handling and dynamics suites. The race camera looks ahead into curves and retracts near walls. View changes and landing damping are covered in test_lens.
- Passing decisions take account of closing traffic, lane occupancy and time to clear another bike. Traffic forecasts update at 10 Hz and the physics step stays at 100 Hz. See test_strategy for side selection, blocked exits and overtaking on boost.
- The garage calls the same dynamics solver at 10 ms intervals for dry, wet and sand previews. The six-stage Sandala tour uses existing courses with fixed variants and conditions. The version 4 save accepts optional career.stars and keeps the best result for each unlocked stage. The four existing cups retain their progress.
- The detailed rider uses a shared suit and helmet texture. Distant riders keep the simpler assembly. Static village geometry uses spatial cells and compact index updates. Distant rocks and vegetation use fewer triangles. The adaptive resolution controller waits for sustained frame-time changes.
- In Chrome with a simulated touch viewport, a fixed 844 × 390 buffer and medium graphics, mean submitted triangles over 80 frames fell from 1,449,157 to 519,027 at village spawn, from 1,480,983 to 535,982 at the shops, and from 1,271,723 to 387,226 on the mountain road. These are geometry counts on a desktop GPU. A phone frame-rate comparison still requires physical hardware.

## Local release 6.0

The geographic entry point is “استكشف صندلة”. Free ride from the events menu opens the same mode. Classic adventure still serves the earlier missions and the fictional hill and track. The solver, motorcycles, controls, instruments, garage, graphics, audio and local inventory remain shared. The v4 save accepts an optional validated district record with season, weather, clock, visits and completion. No precise rider positions or local GPS data are recorded.

The versioned pipeline in tools/geodata produces local metre layers. The optional Sentinel extractor uses a separate cache. Vite resolves layer URLs for the hosted package and embeds the same files into the portable edition. geo.js defers parsing until requested. The world retains raw features for indexing. earth.js and habitat.js build, pool and release scene objects in 200 m cells around the camera path. The same roads feed the terrain mask, routing, driving and map. Tests cover terrain joins, rendered streets and buildings, developer changes, mapped stops, rural gates, mobile layouts, daytime transitions and offline switching to classic play. See [validation and measurements](SANDALA-WORLD.md) and [rebuild instructions](tools/geodata/README.md).

## Village from the film, shared world and loading

Houses along the owner's drive take their wall finish, floor count and red tiled roofs from notes made while watching the film. The notes live in `tools/match_film.mjs`, which ties each one to a surveyed footprint and writes `assets/geodata/filmFacades.json`. Positions along a street are approximate, footprints are never moved, and houses the film does not show keep their earlier look. `node --test tools/test_film_facades.mjs` fails when the list is stale.

`villagePlan.js` and `tools/complete_village.mjs` set the layout beyond the streets: estimated houses in built-up gaps, farm strips and the cemetery. Run the tool again after changing roads or footprints, then `tools/match_film.mjs`.

`graveyard.js` draws the cemetery from what the drive shows at 272 to 289 and 777 to 782 seconds: the stained concrete wall on both streets, two gates, the rusted fence, the mourning canopy, the palm, pines and floodlight masts. The graves behind the wall are invented, lie across the qibla and carry no names. `node --test tools/test_graveyard.mjs` checks that the wall closes and stays off the streets.

`facilityLots.js` lists the fictional service buildings. A lot which fails the checks in `facilities.js` is dropped without an error, so `tools/test_facility_lots.mjs` checks that all seven survive in the completed village. Garden walls, hedges and roadside models keep clear of each forecourt. The police station stands on the street north of the cemetery, not on its ground.

Motorcycles other than sport and dirt models get their own bodies. `frameKit.js` takes the fairing, tank or plastics off the three licensed meshes, `roadster.js` builds naked, retro, touring and adventure bodywork on the remaining engine, frame and wheels, and `boulevard.js` models V-twin cruisers and scooters from scratch. `coachwork.js` stays as the fallback while meshes load.

`riderBody.js` is the rider on foot: one skinned body, a sculpted head and the clothes. The bone joints are moved by `dismount.js`. The rider on the saddle is part of `bike.js` and shares its colours.

`worldConfig.js` holds the address of a Supabase Realtime project for the open world. While it is empty the feature stays hidden and nothing is contacted. `tools/world_relay.mjs` is a local stand-in for tests, reached with `?world=test` on localhost only.

`node tools/pack_assets.mjs` rebuilds the smaller copies in `assets/fast` from the untouched originals.

## Limits and follow-up

The courses use stylized geometry, including distant low-detail crowds. The twenty fictional models use shared class assemblies with their own tuning and finishes. Wet surfaces use material and environment reflections. Weather is selected before starting. Ghost storage is capped at one best-run tape per venue for the most recently improved conditions. Times persist across settings. Slow replays show up to the last eight seconds of the race using a rolling nine-second, 50 Hz buffer in memory. The separate 10 Hz best-time ghost keeps the original seven-value format and 200-second limit. The boost and skid audio are original effects, with no music.

The portable build includes a large single script with map data and engine code. Vite flags its size. Main scenes are created on demand, and the large village remains resident once opened. Further work for low-memory phones includes separate streaming of map tiles and compressed GPU textures, followed by physical-device profiling. The browser playtests and checkJs scope are listed in tools/checks.md and README.md.

The room service is intended for private groups. A public installation needs a continuously running Node process and a shared HTTPS origin. Internet latency, load and physical mobile devices have not been tested.
