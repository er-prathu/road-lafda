# Progress

**Current milestone:** Phase 0, foundation and grey-box driving
**Status:** Built and tested; **waiting for the user's 10-minute drive and approval**
**Last updated:** 2026-12-29

## Next action

1. The user drives the test track (`npm run dev`, http://localhost:5173) and reports how it feels.
2. Log that feedback in the `VEHICLE_PHYSICS.md` tuning log.
3. On approval, write the Phase 1 handoff and start Phase 1.

## Phase 0 results

| Check | Result |
|---|---|
| Type check, production build | Pass |
| Unit and simulation tests | 31 pass |
| Pipeline tests | 15 pass |
| Browser tests (Edge) | 3 pass |
| 0-100 km/h; top speed; 100-0 km/h | 11.55 s; 129 km/h; 37.3 m |
| Frame rate, 1080p, GTX 1050 Ti | 60 FPS average, 59.5 1% low (headless Edge) |
| Physics tick | 0.04 ms in Node, 0.13 ms in Edge |

Built: fixed loop, events, Rapier world, raycast-wheel car, gearbox, test track, keyboard and gamepad input, chase and hood cameras, HUD, tuning panel with presets, recovery. Screenshots are in `docs/screenshots/`. Remeasure with `npm run build` then `node tools/measure.mjs`.

## Phase 0 known issues

- The handbrake spins the car easily. Drift hold and counter-steer assists are Phase 1.
- Gamepad support has not been tried with a real controller.
- No touch controls (Phase 1), so the game can't be driven on a phone yet.
- No sound (Phase 1).
- Rapier returns a new object for each ray and shape cast, a small library-side exception to the no-allocation rule.
- The game bundle is 4.9 MB (1.8 MB gzipped), mostly Rapier's embedded physics engine.
- Frame rate was measured headless; not yet measured in a visible window over 10 minutes.

## M1 results (map preview, now at `/map.html`)

| Check | Result |
|---|---|
| Type check | Pass |
| Unit tests | 9 pass at M1 |
| Pipeline tests | 15 pass, including a byte-identical rebuild |
| Browser tests (Edge) | 2 pass |
| Production build | Pass |
| Map validation | Pass: 96.7% reachable both ways, scale error 0.008% |

Start position: Panvel Station Road, 146.7 m from the station node, heading 206 degrees.

## Known limitations

- All road widths are estimates; only 28% of road length has a name; no road has a Marathi name.
- Only 91 of 2,164 buildings have a known height; building coverage is uneven.
- 25 near-miss road ends, 1 road through a building and 4 odd names need review.
- No elevation, junction polygons, meshes, collision or chunks yet.
- Overture building coverage has not been compared.
- Preview checked in Chromium browsers only; not on a real iPhone, Firefox or Safari.

## Phases

| Phase | Name | Status |
|---|---|---|
| Planning | Architecture and documentation | Done |
| M1 | Real map preview | Done, verified by the user |
| 0 | Foundation and grey-box driving | Awaiting approval |
| 1 | Driving feel and phone check | Not started |
| 2 | Panvel map pipeline | Partly done (stages 1-5, 10) |
| 3 | Blender asset pipeline | Not started |
| 4 | Panvel visuals | Not started |
| 5 | Traffic | Not started |
| 6 | Racing and challenges | Not started |
| 7 | Meme engine and audio | Not started |
| 8 | Career slice and garage | Not started |
| 9 | MVP release | Not started |

## Known problems

- C: had about 9 GB free on 2026-12-29. Keep caches on E:.
- Blender MCP responds (Blender 5.3.1); server 2.7.1 is available, 2.7.0 is running.

## Waiting on the user

- A 10-minute test drive for Phase 0.
- Local photos and notes for Panvel landmarks (needed for Phase 4).
- Voice recordings (needed for Phase 7).
- A budget Android phone to test on (needed for Phase 9).

## Session log

| Date | Work | Result |
|---|---|---|
| 2026-12-29 | Environment check, OSM coverage check, plan and docs | Docs written; no game code |
| 2026-12-29 | Project setup, map pipeline, map preview | M1 built |
| 2026-12-29 | Map verified by user; Phase 0 built | Awaiting test drive |
