"""Run after npm run build. Packages can be extracted into empty directories."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
def package(name, base, paths):
    with ZipFile(root / name, 'w', compression=ZIP_DEFLATED) as target:
        for path in sorted(paths):
            if path.is_file():
                target.write(path, path.relative_to(base).as_posix())
    with ZipFile(root / name) as archive:
        if archive.testzip() is not None:
            raise RuntimeError(f'Archive verification failed for {name}')
        print(name, len(archive.namelist()), 'files', (root / name).stat().st_size, 'bytes')

if not (dist / 'index.html').is_file() or not (dist / 'credits/map/SOURCES.md').is_file():
    raise RuntimeError('Run npm run build first')

package('Sandala-Web.zip', dist, dist.rglob('*'))
# Explicit source allowlist. Browser profiles, developer files, recordings,
# local QA output, keys and generated archives stay outside the package.
source = [
    root / name for name in [
        'index.html', 'horizon.png', 'cover.png', 'sandala-cover.png', 'شعار البيتسا.jpeg',
        'Sandala.blend', 'Sandala-World.blend', 'README.md',
        'DEVELOPMENT.md', 'SANDALA-WORLD.md', 'package.json', 'package-lock.json', 'server.mjs', 'tools/rooms.md',
        'tsconfig.json', '.gitignore', 'music-5s-bb1afbd80acd.wav'
    ]
]
world = [path for pattern in ['tools/geodata/*.py','tools/geodata/*.mjs','tools/geodata/*.json','tools/geodata/*.txt',
         'tools/geodata/*.md','tools/geodata/sector_view.html','tools/geodata/*.geojson','assets/geodata/*.json',
         'assets/geodata/*.md','assets/geodata/*.txt','assets/landmarks/*.glb','assets/adhan/*','assets/voice/menu-nasheed.mp3','assets/voice/README.md',
         'assets/masonry/*.jpg','assets/masonry/*.glb','assets/masonry/*.json','assets/masonry/*.md','Sandala-Houses.blend',
         'assets/landmarks/*.gltf','assets/landmarks/README.md'] for path in root.glob(pattern)]
source.extend(world)
for pattern in ['*.js', '*.css', 'pro/*.js', 'pro/*.css', 'pro/*.md', 'assets/home/*', 'assets/voice/*.wav', 'test.mjs', 'tools/*.mjs', 'tools/*.py',
                'docs/*-V7.md', 'docs/*-V8.md', 'docs/*-V9.md', 'docs/*-V10.md', 'docs/*-V11.md', 'docs/*-SOURCES.md', 'marketConfig.json',
                'tools/checks.md', 'tools/triangles.json', 'tools/browser.d.ts',
                'icons/sandala-*.png', 'icons/sandala.svg', 'assets/sandala-sunset.png', 'assets/venues/*.jpg',
                'assets/bikes/*.glb', 'assets/bikes/convert.mjs', 'assets/bikes/README.md',
                'assets/map/*.txt', 'assets/map/*.md', 'assets/map/*.json',
                'assets/streets/*.jpg', 'assets/streets/README.md',
                'assets/studio/*.jpg', 'assets/studio/*.hdr', 'assets/studio/README.md']:
    source.extend(root.glob(pattern))
package('Sandala-Source.zip', root, source)
# Single Node process serving the built web game and the same-origin room
# service. Only include its runtime module graph and Three's ESM distribution.
runtime = [
    'server.mjs', 'package.json', 'competition.js', 'circuits.js', 'data.js',
    'equipment.js', 'dynamics.js', 'phoneData.js', 'assets/map/streets.json', 'assets/map/sites.json',
    'assets/map/ground.json', 'tools/rooms.md', 'node_modules/three/LICENSE',
    'node_modules/three/package.json', 'node_modules/three/build/three.module.js',
    'node_modules/three/build/three.core.js'
]
for name in runtime:
    if not (root / name).is_file():
        raise RuntimeError(f'Missing room dependency {name}')
package('Sandala-Rooms.zip', root, [
    *(root / name for name in runtime), *dist.rglob('*')
])
package('Sandala-Map.zip', root, [
    *world,
    root / 'wayfinding.js', root / 'villageRoads.js', root / 'sandalaStreets.js', root / 'shopSites.js',
    root / 'facilities.js', root / 'facilityArchitecture.js', root / 'outdoorSites.js', root / 'docs/GEOGRAPHY-V9.md',
    root / 'shopCorrections.js', root / 'pianoHouse.js', root / 'qudsHomes.js', root / 'streetProfiles.js',
    root / 'recordedRide.js', root / 'recordedSites.js', root / 'docs/GEOGRAPHY-V7.md',
    root / 'streetPlates.js', root / 'homePlots.js', root / 'entryScenery.js',
    root / 'liwanYard.js', root / 'trafficCalming.js', root / 'streetMargins.js', root / 'roadsideModels.js',
    root / 'streetCars.js', root / 'parkedCar.js', root / 'residential.js', root / 'courtyards.js', root / 'habitatIndex.js',
    root / 'shopStreetDetails.js', root / 'earthRoads.js', root / 'earthFields.js', root / 'streetFinish.js',
    root / 'streetCorners.js', root / 'streetStops.js',
    root / 'tools/build_houses.py',root / 'tools/check_houses.py',root / 'tools/plan_houses.mjs',root / 'tools/bake_glazing.mjs',
    *root.glob('tools/blender_*.py'),root / 'buildingKit.js',root / 'roomRays.js',
    root / 'assets/streets/README.md',
    root / 'SANDALA-WORLD.md',
    root / 'Sandala.blend', root / 'Sandala-World.blend', root / 'tools/prepare_map.py',
    root / 'tools/triangles.json', root / 'tools/build_village.py',
    root / 'tools/elevation.py', root / 'tools/ground.py', root / 'tools/vegetation.mjs',
    root / 'tools/mosque_blender.py',root / 'tools/plots.py',
    *(root / 'assets/map').glob('*')
])
