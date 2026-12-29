# Technology stack

Versions were read from the npm and PyPI registries on 2026-12-29. Installed and working: three 0.187.0, @types/three 0.187.0, Rapier 0.21.0, TypeScript 7.1.2, Vite 8.4.6, Vitest 5.1.2, Playwright 1.66.1, `@types/node`. **Everything else is not installed or tested yet.**

## Game

| Package | Version | From phase | Purpose |
|---|---|---|---|
| `three` | **0.187.0** | 0 | Rendering |
| `@types/three` | Match 0.187 | 0 | Types |
| `@dimforge/rapier3d-compat` | 0.21.0 | 0 | Physics (WASM embedded in JS) |
| `typescript` | 7.1.2 | 0 | Strict types |
| `vite` | 8.4.6 | 0 | Dev server and build |
| `vitest` | 5.1.2 | 0 | Unit and simulation tests |
| `@playwright/test` | 1.66.1 | 0 | Browser tests |
| `zod` | 4.6.7 | 1 | Content and save validation |
| `postprocessing` | 6.39.6 | 4 | Desktop effects |
| `n8ao` | 2.1.2 | 4 | Optional ambient occlusion, High only |
| `preact` | Choose at Phase 6 | 6 | Menus |
| `idb` | 8.0.4 | 8 | IndexedDB wrapper |
| `mediabunny` | 1.66.8 (MPL-2.0) | 11 | Video export |

## Asset tools

| Tool | Version | From phase | Purpose |
|---|---|---|---|
| `@gltf-transform/cli` | 4.5.1 | 3 | GLB optimisation |
| `meshoptimizer` | 1.3.0 | 3 | Geometry compression and decoder |
| KTX2 encoder | Choose at Phase 3 | 3 | GPU texture compression; a separate download, needs user approval |
| Blender | 5.3.1 (installed) | 3 | Modelling |
| Blender MCP | 2.7.0 (2.7.1 available) | 3 | Claude-driven modelling |

## Map pipeline (Python 3.12, managed by uv; exact versions in `pipeline/uv.lock`)

| Package | Purpose | State |
|---|---|---|
| `shapely` 2.2.0 | Geometry | In use |
| `pyproj` 3.8.0 | Projection | In use |
| `networkx` | Connectivity | In use |
| `numpy` | Coordinate fit | In use |
| `pyyaml` | Region and override files | In use |
| `pytest` | Tests | In use |
| `scipy` | Elevation solver | Phase 2 |
| `trimesh` | Meshes and GLB | Phase 2 |
| `rasterio` | Terrain | Phase 13 |

OSMnx and GeoPandas are not used (D-017).

## Key reasons

**Three.js 0.187.0, not 0.188.0.** `postprocessing` 6.39.6 declares `three < 0.188.0`. Upgrade both together or neither.

**WebGLRenderer, not WebGPURenderer.** Our scene has many separate meshes. A forum report on r183 describes WebGPURenderer as slower for that case, and popular effect libraries depend on WebGLRenderer. Revisit after the MVP with our own benchmark.

**Our own tyre model on Rapier.** Rapier ships `DynamicRayCastVehicleController`, ported from Bullet. Drifting, assists and weight transfer need direct control of tyre forces. Rapier still provides bodies, collisions and raycasts.

**`-compat` build.** It avoids WASM bundler configuration at the cost of a somewhat larger download. Measure the plain and SIMD builds in Phase 9 if loading misses its target.

**No React in the game loop.** Per-frame HUD values are written straight to the DOM. Preact handles menus only.

**No ECS.** About 40 active vehicles don't justify one.

## Rejected

| Option | Reason |
|---|---|
| Unity or Godot web export | Heavier downloads; weaker fit with the Claude Code workflow |
| React Three Fiber | React reconciliation near a hot loop |
| CesiumJS / 3D Tiles | Built for globes, not dense arcade streets |
| Commercial map APIs | Cost and licensing |

## Hosting

Cloudflare Pages. Free-plan limits: 20,000 files per site and 25 MiB per file. No chunk or asset may approach 25 MiB.

## Machine setup

C: had 8.7 GB free on 2026-12-29. Set these before installing anything:

| Variable | Value |
|---|---|
| `npm_config_cache` | `E:\dev-cache\npm` |
| `PLAYWRIGHT_BROWSERS_PATH` | `E:\dev-cache\playwright` |
| `UV_CACHE_DIR` | `E:\dev-cache\uv` |

These are user environment variables, so ask the user before setting them permanently. Setting them only for the current shell needs no approval.

Not installed: pnpm, ffmpeg, GitHub CLI. The MVP needs none of them.

## Upgrade rule

Upgrade one dependency at a time, run every check, drive the game, and log it in `DECISIONS.md`. If a tool doesn't support TypeScript 7, record the problem and the version you moved to.
