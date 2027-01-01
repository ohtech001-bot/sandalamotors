# Motorcycle mesh credits

The original models were made available by their authors under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). These assets are adaptations by the game developers. No author or manufacturer endorsement is implied.

- [yamaha yzf-r3 2017](https://sketchfab.com/3d-models/yamaha-yzf-r3-2017-e346487f74504cc780a4aa6b92c5ee24) by [e-restrepo1114](https://sketchfab.com/EmanuelRestrepoVelez). [Original archived GLB](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-139/e346487f74504cc780a4aa6b92c5ee24.glb).
- [Yamaha R1M](https://sketchfab.com/3d-models/yamaha-r1m-cc5e33e96a6241afa88ec00cd6867b80) by [shindedhirendra780](https://sketchfab.com/shindedhirendra780). [Original archived GLB](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-102/cc5e33e96a6241afa88ec00cd6867b80.glb).

- [Yamaha YZF450F](https://sketchfab.com/3d-models/yamaha-yzf450f-1e41ed7fa5034f878bbbf637728a26e9) by J6HDCreations (now JJDYT). [Original archived GLB](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-104/1e41ed7fa5034f878bbbf637728a26e9.glb).

The original artist-supplied license and source metadata were verified in the GLBs. The files in this directory have been transformed into metres with the rear axle aligned to the origin on the ground, grouped into moving wheels and fixed components, and stripped of unused data. The R1M's original rig has been baked and its mesh simplified for browser use. The game applies its own finishes, paint, rider and lighting.

The R3, R1M and YZ450F represent their respective real-world designs. Naked, retro, touring and adventure models reuse the engine, frame, suspension and wheels of these meshes at runtime, without the original fairing or plastics, under bodywork drawn in `roadster.js`. Cruisers and scooters use no part of them. Other sport and dirt bikes use a body from the same general performance category as a placeholder, with game-specific paint and performance. The visual models are artistic interpretations, not factory CAD or scans.

To regenerate the derivatives from the project root, install the optional `meshoptimizer` package and run `node assets/bikes/convert.mjs path/to/r3-source.glb path/to/r1m-source.glb path/to/450-source.glb`. The shipping game loads the bundled GLBs directly and does not contact the archive.
