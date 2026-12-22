# Lake Coeur d'Alene sailing scene

Sail a small boat past the Coeur d'Alene Resort and Tubbs Hill in a browser tab. The land, trees and town come from public survey data, and the water runs on wave physics.

**[Open the live scene](https://cda-sail.vercel.app)** (about 134 MB on a computer, about 60 MB on a phone)

![The sailboat at sunset, with the resort and Tubbs Hill behind it](media/sunset-chase.jpg)

| Midday | From the bow | At the helm |
|---|---|---|
| ![The boat at midday](media/day-chase.jpg) | ![The resort from the bow](media/day-bow.jpg) | ![The cockpit in evening light](media/gold-helm.jpg) |

## What is in it

- **Water:** FFT wind waves, a simulated boat wake with foam, and real reflections.
- **Boat:** a sailboat that responds to wind, sail trim, rudder and motor.
- **Land:** USGS terrain and aerial photos, with trees placed from LiDAR.
- **Town:** the resort, docks and city buildings, from OpenStreetMap footprints.
- **Light:** midday, golden evening and sunset skies.
- **Phones:** touch controls and a lighter set of data.

Built with three.js 0.188 (WebGL2) and Vite, in plain JavaScript modules.

## Run it

Needs Node.js 20.19+ or 22.12+.

    npm install
    node get-data.mjs   # once: downloads about 134 MB of 3D data into public/
    npx vite            # http://127.0.0.1:5188

For only the water, sky and boat, run `node get-data.mjs --water` (about 5 MB) and open `/examples/water.html`.

| Key | Action |
|---|---|
| `A` `D` | Steer |
| `W` `S` | Sail trim |
| `Shift` | Motor |
| `1` `2` `3` `4` | Helm, bow, chase and fly cameras |
| `T` `V` `M` `H` | Time of day, wind, sound, hide text |
| `F` | Show the frame rate |

URL options: `?t=day|gold|sunset`, `?v=helm|bow|chase|fly`, `?w=0..2` (wind), `?touch=1` (phone version on a desktop).

## Take parts of it

`AGENTS.md` lists what each part needs, the data formats and the rules that are easy to break. Coding agents read it when you open the folder. Start from `examples/water.js` for anything with water, sky or the boat.

## Where things are

| File | What it does | Needs |
|---|---|---|
| `src/water.js` | `Waves`: FFT wind waves. `Wake`: boat wake solver and foam. `Water`: surface mesh and shader | `env.js`, `HULL` from `boat.js`, height map `uH0` |
| `src/env.js` | Sky, sun, haze, terrain shadows, material patch `std()`, full-screen pass helper | sky files in `public/data` |
| `src/terrain.js` | Quadtree terrain, height functions (`HF`), rock relief, texture loading | `h*.bin`, `img*`, `dsm.bin` |
| `src/forest.js` | Impostor trees (8 view angles, 2 heights) placed from LiDAR | `tree_*`, `near.*`, `far.*` |
| `src/grass.js`, `src/rocks.js` | GPU bunch grass, scanned boulders | terrain, `public/rocks` |
| `src/boat.js`, `src/build.js` | Sailboat model, sailing physics, geometry helpers | `Waves.height()` |
| `src/town.js` | Resort, docks, city buildings | `buildings.json`, `piers.json`, `blue.json` |
| `src/main.js` | Start-up, cameras, input, bloom, ambient occlusion, colour curve, adaptive resolution | everything |
| `src/device.js`, `src/touch.js` | Phone profile, touch controls | |
| `src/bin.js` | File loader with retries, reads the packed web build | |

World frame: x east, z south, y metres above the lake. Phone data goes in `public/m`: run `node get-data.mjs --phone` to get it. `?touch=1` and real phones need it.

The data comes from https://cda-sail.vercel.app, so download it soon and keep your own copy. Its tree normal maps are half size.

`tools/` holds the Python scripts that made the data, for reference. Their source downloads are not included, so most will not run as they are. `tools/build_web.sh` makes a compressed web build in `deploy/` (needs Python with numpy in `.venv`).

To reuse only the water, start with `water.js` and `env.js`. Replace the `uH0` lake-bed lookup and the `HULL` cut-out with your own, or with constants.

## Known limits

- The resort is modeled as it was before the Sherman Tower expansion.
- Tree species are estimated. Tree positions and heights come from LiDAR.

## Data credits (keep these if you publish)

- Buildings and docks: (c) OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright
- Terrain and LiDAR: U.S. Geological Survey. Aerial photos: USDA NAIP.
- Tree, rock, ground and sky sources: Poly Haven, CC0.
