# Progress

**Current milestone:** Phase 1, driving feel and phone check (hard gate)
**Status:** Features built and tested on the PC; **waiting for the user's drive, the iPhone test and outside testers**
**Last updated:** 2026-12-29

## Next action

1. The user checks that a controlled 3 s drift is learnable in about 5 minutes, and whether sound is heard on the iPhone.
2. Three of four outside testers want another lap. Log feedback in the `VEHICLE_PHYSICS.md` tuning log (two rounds left).
3. No map work until the user says it is fun.

## Phase 1 results

| Check | Result |
|---|---|
| Type check, production build | Pass |
| Unit and simulation tests | 50 pass |
| Browser tests (Edge) | 11 pass, including multi-touch at iPhone 16 Pro sizes |
| Scripted drift | Held 3.3 s at up to 36 degrees, both directions |
| PC, 1080p | 60 FPS average, 59.4 1% low; 67 draw calls; tick 0.10 ms |
| Mobile budget scene, on the PC in a phone-sized window | 30 FPS; 300 draw calls; 456k triangles (25 s run, not 15 minutes) |

Built: drift detection and assists, nitro, damage, recovery with stuck prompt, config checks, two touch layouts, quality tiers, synthesised sound, new placeholder car, skid marks and dust, blind preset comparison, stress scene. Screenshots: `docs/screenshots/phase1-*.png`.

## Mobile controls redesign (2026-12-29)

Translucent arrow and pedal pads with icons, slide from gas to nitro or drift, optional auto acceleration, about 0.5 s hold to reverse, compact HUD with health and nitro bars, pause menu (repair, sound, steering mode, auto acceleration). Desktop keyboard play is unchanged. Screenshots: `docs/screenshots/mobile-*.png`. The user confirmed the new controls appear on the iPhone (2026-12-29, after reopening the tab). The user then reported they **feel good** (feedback round 1). **iPhone 15-minute stress run passed** (2026-12-29): 29.8 fps average, lowest 22, 15.1 minutes, portrait, dev server.

## Phase 1 not done or not verified

- The game **loads on the user's iPhone** over local Wi-Fi (2026-12-29, portrait screenshot). Driving, both layouts, sound and frame rate on it are not yet reported.
- **Sound has not been listened to**; tests only show it raises no errors.
- Gamepad has not been tried with a real controller.
- The 5-minute drift learning check and outside testers need people.
- The starting tier comes from the pointer type, not a benchmark (D-026).
- An HTTPS preview needs hosting, which needs the user's approval. Local network testing uses plain HTTP.
- Nitro refills only from drifts until there is traffic for near misses.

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
| 0 | Foundation and grey-box driving | Done, approved by the user |
| 1 | Driving feel and phone check | Built; awaiting testing |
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

- Phase 1 testing on the PC, an iPhone and with outside testers.
- Local photos and notes for Panvel landmarks (needed for Phase 4).
- Voice recordings (needed for Phase 7).
- A budget Android phone to test on (needed for Phase 9).

## Session log

| Date | Work | Result |
|---|---|---|
| 2026-12-29 | Environment check, OSM coverage check, plan and docs | Docs written; no game code |
| 2026-12-29 | Project setup, map pipeline, map preview | M1 built |
| 2026-12-29 | Map verified by user; Phase 0 built | Awaiting test drive |
| 2026-12-29 | Phase 0 approved; Phase 1 built | Awaiting testing; Phase 1 not committed |
