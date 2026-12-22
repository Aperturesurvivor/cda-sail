# Guide for coding agents

Photoreal sailing scene: Lake Coeur d'Alene, Idaho. Plain JavaScript modules, three.js 0.188, WebGL2, Vite. No framework, no tests, no type checks. The person you are helping probably wants to take parts of this for another project.

## Set up

Needs Node 20.19+ or 22.12+.

    npm install
    node get-data.mjs           # full scene, about 134 MB into public/. --water = small set for the example, --phone = adds the phone set
    npx vite                    # http://127.0.0.1:5188 (full scene) and /examples/water.html (water, sky, boat only)

`public/` is empty until `get-data.mjs` runs. "Loading failed" in the page means data is missing. The data host is https://cda-sail.vercel.app and may go away: keep a copy.

## Taking a part out

Start from `examples/water.js` for anything with water, sky or the boat. It is the smallest working setup, with comments on each step.

| Want | Copy | You must supply |
|---|---|---|
| Water (waves, reflections, foam) | `water.js env.js boat.js build.js bin.js device.js` | see example. `boat.js` is needed only for the `HULL` GLSL string that cuts the hull out of the water |
| Water without a boat | same | in `water.js`, drop the `HULL` import and the `hullW` discard line, and do not call `wake.update`; still set `uWk`/`uFm` from the `Wake` object |
| Wave heights on the CPU (floating objects) | `Waves` | `waves.height(x,z,t)`; it sums the 60 largest waves, so it is close to the GPU surface, not equal |
| Boat and sailing physics | `boat.js build.js env.js` | `waves` (or `{height:()=>0}`), `T.height(x,z)` = ground height, wood texture `tex.wood2` |
| Sky, sun, haze | `env.js bin.js device.js` | `sky_*` and `env_*` data, `T.dsm` and `T.h1` height textures (1x1 is fine) |
| Trees | `forest.js`, plus `bcTex` from `terrain.js` | `tree_*` atlases, `trees.json`, and instance lists in the `near.*` layout below |
| Terrain | `terrain.js env.js bin.js device.js` | height and photo files; ranges are hard-coded in `hgt()` and `albedoAt()` |
| Buildings, docks | `town.js build.js env.js` | `buildings.json piers.json blue.json` |
| Tone curve, bloom, ambient occlusion | `post`, `down`, `aoM` in `main.js` | HDR target with a float depth texture |

## Rules that are easy to break

- Frame: x east, y up, z south, metres. Water level is y = 0. Boat forward is +x in its own space; `psi` is the heading angle, forward = (cos psi, 0, sin psi).
- Colour is linear HDR until the last pass. `ShaderMaterial`s here do not tone-map, so rendering straight to the canvas looks wrong.
- Per-frame order: boat, camera, `env.follow`, `waves.update`, `wake.update`, LOD updates, `water.reflect`, main render, post. `Wake` swaps its buffers, so reassign `uWk` and `uFm` every frame.
- `G` in `env.js` holds uniforms shared by every shader. `G.uH0` must be set before the water or wake renders.
- Lit meshes use `std()` in place of `MeshStandardMaterial`. It adds terrain shadows and haze by patching three.js shader chunks, so check it when you change the three.js version.
- `r.capabilities.reversedDepthBuffer` can be false. Then far depth is 1. See `RV` in `main.js`.
- `env.set(k)` is async and must finish before the first frame.
- `device.js` picks `LITE` (phones) at import time. `?lite=1`, `?lite=0` and `?touch=1` force it. LITE reads from `public/m`.
- Build file addresses from `ROOT` or `BASE` in `device.js`. The web build uses relative addresses, so it can run from a subfolder.

## Data formats (little endian)

- `h0/h1/h2/dsm.bin`: uint16 grids, row 0 = north. Metres = value / scale - offset: h0 and dsm /150-40, h1 /40-40, h2 /30-200. Sizes 4096, 2048, 2048, 2048. Widths 8192 m, 32768 m, 100000 m, 8192 m (dsm). `dsm` includes trees and buildings.
- `img0/1/2.bc1`: BC1 aerial photos with mips, 8192, 4096 and 2048 px, same extents as h0, h1, h2.
- `tree_a.bc7`, `tree_n.bc7`: BC7 texture arrays, 12 layers of 3072x1536, 8 angles by 2 elevations. a = colour and alpha, n = normal and occlusion.
- `near/far.f32`: x, y, z, tree height (float32). `.u8`: species layer, rotation, tint, random. `.json` `c` = [chunk x, chunk z, first, count, min y, max y].
- `rocks.f32`: 8 floats per rock: x, y, z, scale, yaw, tilt, squash, spare.

## Check your work

Open the page and look at it: most faults here are visual and throw no error. `window.__S` has the renderer and objects. In the full scene, `__S.setMode('helm'|'bow'|'chase'|'fly')` and `await __S.setTime('day'|'gold'|'sunset')` move between views. Key F shows fps.

## Licences

Keep the OpenStreetMap credit (ODbL) if buildings or docks are published. Terrain, LiDAR and photos: USGS and USDA. Poly Haven assets: CC0. The code itself has no licence file: ask its author about terms.
