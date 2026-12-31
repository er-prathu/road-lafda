# Progress

**Current milestone:** Living street: performance pass and first slice (`?alive`), Phase 1 gate still pending
**Status:** Committed, pushed and published (`12c7815`), including reset-to-road, the reverse button, the crowd, goods tempo and draw-call trims. **First real iPhone benchmark done (2026-12-31). Living traffic, the Local Sutli time trial and spoken reactions are committed, pushed and published (`da1d8bd`)**
**Last updated:** 2026-12-30

## Next action

1. On the iPhone, same Wi-Fi: `http://192.168.0.122:4173/?alive&bench` (60 s), `?alive&bench=900` (15 min, for heat). Tap "Copy results" and send them. `?alive&perf` shows the live read-out.
2. Human checks are in `HUMAN_PLAYTEST_BACKLOG.md`. **Phase 2 map work stays blocked** until the Phase 1 gate passes.
3. Public build: https://er-prathu.github.io/road-lafda/ (`d5d9d2f`, including the ten voice clips; add `?alive`, or `?alive&dev` for the clip panel). All four pages loaded without errors (2026-12-31).

## Ten recorded lines bundled (2026-12-31, publication approved by the user)

- `public/assets/audio/memes/` holds ten AI-generated samples (two fictional voices), one per reaction event; WAV masters, the pack's manifest and notes are in `audio-source/memes/`. The other 23 lines are subtitle-only.
- First approved for local testing only; the user then approved committing, pushing and publishing them (2026-12-31). The generating tool and its terms are still not recorded.
- Mixing: preloaded and decoded at the first tap or key, voice gain 1.4, engine and tyres down 30% under dialogue, one clip at a time, 8 s cooldown (mission results skip it), 30 s repeat rule, subtitle held for the length of the line, pause and restart cut it off.
- `?alive&dev` has "Trigger as in game" and a ▶ per clip.
- Checks: 101 unit and sim tests, 38 browser tests (all ten events through the game's reaction path, mute, meme switch, restart, pause, missing file); mission completion on a shortened course; all ten files load under `/road-lafda/`. A real collision was driven; the other events were triggered from the panel. Not heard by a person in game, and no real iPhone or Safari run.

## Meme discovery tool (2026-12-31, developer only)

- `npm run memes:find` opens `/tools/meme-discovery/` on the dev server. It searches the metadata of `sleeping-ai/MemeEffect-382K` through Hugging Face's search API; no audio or dataset download. It is not in the production build.
- Flow: search, filter, shortlist, record permission, export the approved manifest, then `npm run memes:add -- <manifest> <audio folder>` copies your own cleared files into the game.
- **Rights:** the dataset is CC BY-NC-ND 4.0 for research and does not clear the recordings in it (film, TV and real people's voices are common). Nothing is approved without written permission from the owner.
- One live run: 650 unique sounds after excluding 212 explicit and 349 music records; 79 pass the default Indian/8 s filters; very few match a gameplay category (crash 1, near miss 1, failed 2, completed 1, the rest 0).
- Exclusion uses the dataset flags plus a word list, so listen before trusting a clip. `RoadLafdaMemes.ts` was never found; cleared audio goes into `content/memes/clips.json`.
- Overtaking, traffic jam, police, nitro and wrong direction have no game event yet.

## Recorded meme audio (2026-12-31, `8784541`, published)

- Browser speech and the synthesised jingles are removed. A moment plays a recording if one is available, otherwise the subtitle alone. `content/memes/clips.json` lists shipped clips and is **empty**: no recording is cleared yet.
- Rules: 8 s between clips (this includes race results), 30 s before the same clip repeats, engine and tyres drop to 30% under dialogue, one clip at a time, M / J / pause stop it. A file name starting with a line id (`crash.05 …mp3`) plays only with that subtitle.
- `?alive&dev` opens the "Meme audio" panel: import MP3/WAV per event (kept in this browser only, never uploaded), preview, remove.
- `RoadLafdaMemes.ts`, mentioned in the request, was not found on the PC, so it is not integrated.
- Checks: type check, build, 94 unit and sim tests, 25 browser tests (with a generated test tone). Not heard with a real recording or on a real phone.

## Living traffic and "Local Sutli!" (2026-12-31, `da1d8bd`, published)

Asked for: enrich the invented junction and add the first mission. The real map stays pending and external playtesting stays incomplete.

- Traffic: cars, a bus, scooters with riders, rickshaws and tempos (12 high / 9 phone / 5 low). Lane changes and overtaking behind blinking indicators, pull-overs, sudden stops with hazards and scooter cut-ins (only well ahead of a moving player), dogs crossing when the road is quiet. Instanced car/bus/scooter drawing, far vehicles not drawn, far bodies parked.
- Time trial: `?alive`, "Local Sutli!" button or Enter. 9 checkpoints, 3-2-1, 90 s limit, drift (-1 s, 1.2 s slide) and near-miss (-0.5 s) credits up to 8 s, failure on time or a battered car, result screen, instant restart (same street each run), best time in `localStorage`. Free drive is unchanged; Esc or Quit returns to it.
- Reactions: event-driven subtitles with per-kind cooldowns, signature line first.
- Reusable for the real map: `missions/timeTrial.ts` and `memes/reactions.ts` take plain numbers and events; traffic takes route polylines (junction size and lane-change limits in `traffic.ts` are still specific to this street).

| Measure (headless Edge on the PC) | Desktop 1080p | Phone-sized (simulated) |
|---|---|---|
| Traffic milestone: fps / 1% low | 58 / 55.2 | 29 / 28.1 |
| Final: fps / 1% low / worst ms | 58 / 55.1 / 18.9 | 29 / 27.6 / 36.7 |
| Final: worst draw calls / triangles | 269 / 495,520 | 241 / 425,972 |
| During a race (8 s from the start line, `?perf`): fps / draw calls / triangles | 58 / 165 / 389k | 29 / 164 / 304k |

Checks: type check, build, 90 unit and sim tests, 24 browser tests. A scripted driver finishes the route on an empty street in 54 s. The success screen and saved best were checked on a shortened two-checkpoint course.

Not verified or known: no human has driven the mission, so the 90 s limit and bonuses are untuned; no real phone run of this version; spoken lines and jingles not heard; Marathi/Hinglish wording unchecked; scooter and dog models only seen at a distance; in one of five traffic seeds two vehicles graze for a few ticks at the junction turn (the shipped seed and the test seeds are clean).

## First real iPhone benchmark (2026-12-31)

`?alive&bench`, 60 s, portrait, iPhone on iOS 18.7: **29.6 fps average, 1% low 15.1, worst frame 250 ms**, at most 206 draw calls and 414,024 triangles. The user also reports reset and reverse work.

- Average holds the 30 fps mobile cap, and calls and triangles are inside their limits.
- The stutters are not explained. The bench itself jumps the car every 1.5 s, and a screenshot or app switch can also stall a frame.
- Still not done: the 15-minute run (heat), landscape, sound by ear.
- Added after that run (`12c7815`, published): `?bench` now traces frames over 50 ms (`src/debug/slowFrames.ts`), with the cause it can see: new shader, new upload, after a jump, game code, or outside game code. PC run: no slow frames at either size (`bench-slow-trace.json`), so only the phone can show the causes.
- Second iPhone run with the trace (Wi-Fi): 29.1 fps, 1% low 21.7, worst 47 ms, **no frame over 50 ms**. The earlier 250 ms stall did not recur, so its cause stays unknown; an interruption such as the screenshot is possible but not shown.


## Reset to road and reverse button (2026-12-30, `7624ea4`, published)

Asked for after the user played: reset left the car off the road, and the phone had no visible reverse.

- Reset (hold R, or the phone's RESET button) now puts the car on the nearest road, in the left lane, facing the way it was going. All three tracks.
- The phone has a REVERSE button: it brakes if still rolling forward, then backs up. Holding brake still reverses as before.
- Checks: type check, 77 unit and sim tests, build, and 13 browser tests (touch, game, alive, street) pass. Driven in headless Edge at phone size on `?alive`: reset from the footpath and reverse both worked, 30 fps (mobile tier cap).
- Seen in portrait: after reversing about 6 m the camera can sit over a rickshaw queued behind the car.
- Not verified: a real phone, a gamepad.

## Living street results (2026-12-30)

All measured in headless Edge on the PC. "Phone-sized" is the mobile tier in a small window on the PC's GPU: **simulated, not a phone**. This headless browser paces frames at about 56.6 Hz (28.3 with the phone cap), so frame rates show the target is held, not how much headroom there is.

| Scene, worst view | Draw calls | Triangles with shadows | FPS / 1% low | Textures (estimate) |
|---|---|---|---|---|
| `?street` before, 1080p | 219 | 1,157,548 | 56.6 / 55.2 | 67 MB |
| `?street` after, 1080p | 180 | 328,300 | 56.6 / 55.2 | 53 MB |
| `?street` before, phone-sized | 219 | 1,157,620 | 28.3 / 27.8 | 55 MB |
| `?street` after, phone-sized | 175 | 299,094 | 28.3 / 27.8 | 41 MB |
| `?alive`, 1080p (40 views) | 271 | 481,802 | 56.7 / 55.2 | 53 MB |
| `?alive`, phone-sized (40 views) | 240 | 421,502 | 28.3 / 27.7 | 41 MB |

`?alive` is inside the caps (phone 300 calls / 450k; PC 350 / 900k) but over the plan's phone targets of 200 calls (240) and 411k (422k).

Raw results and screenshots: `docs/screenshots/alive/`. `node tools/bench.mjs <label> alive` repeats the run.

| Check | Result |
|---|---|
| Type check, asset validator, production build | Pass |
| Unit and simulation tests | 72 pass: left-hand lanes, 3 x 30 simulated minutes of traffic without overlap or jam, 1,000 charges at the pedestrian without contact, ramming a rickshaw |
| Browser tests (Edge) | 18 pass, including `?alive`, horn reply and bench mode |
| Not checked | Real iPhone, real gamepad, sound by ear, Marathi by a fluent reader, a person driving the junction |

Built: kit LOD1/LOD2 with 24 m cells, shadow stand-ins, shared textures, lighter car on mobile, quality setting and performance overlay, benchmark mode. Junction from `content/streets/alive.json` through `world/streetPlan.ts` (takes road polylines like the map graph), left-hand rickshaws, horn (H or the touch button), one walking person, scooters, palms and banyans, new shop signs and station board, barricades, synthesised ambience, subtitle reactions.

### Second pass (`7ce1e13`)

Added: up to 10 walkers (7 on phones, 4 on low), a goods tempo in every third traffic slot, merged distant vehicle parts, merged chrome and lamp materials on phones. Fixed: mirrored rear plate on the rickshaw.

| `?alive`, worst view | Triangles | Draw calls |
|---|---|---|
| 1080p | 495,922 (was 481,802) | 258 (was 271) |
| Phone-sized (simulated) | 424,558 (was 421,502) | 232 (was 240) |

Still over the phone plan of 200 calls and 411k. Cells of 32 m or 40 m reach 210 or 193 calls but pass the 450k triangle cap, so they were not used. **Frame rates from this pass are not usable:** something else held the GPU at about 93% and even the untouched test track dropped to 45 fps (1% low 15). Checks: 73 unit and simulation tests, 18 browser tests (one passed on rerun after hitting its 30 s limit, since raised), asset validator, type check, build.

Not built from the plan: a 40-person crowd, moving scooters, cars or buses, dogs, monsoon.

## Art upgrade results (2026-12-30)

| Check | Result |
|---|---|
| Type check, production build | Pass |
| Unit and simulation tests | 60 pass |
| Browser tests (Edge) | 16 pass, including the street |
| Validator | All four files pass (budgets raised for stall and kit, D-034) |
| `?street`, 1080p, headless Edge | 57-60 fps; up to 219 draw calls and 1.15M triangles (earlier 74 / 393k was the end of the drive only). **Over the mobile budget** |
| Test track `?stress` on PC | 298 draw calls, 512k triangles: over the mobile budget |
| Not checked | iPhone, real gamepad, sign spelling by a Marathi reader |

## Phase 3 first pass (replaced by the upgrade above)

| Check | Result |
|---|---|
| Type check, production build | Pass |
| Unit and simulation tests | 60 pass, including 10 validator cases |
| Browser tests (Edge) | 15 pass: model loads, fallback works, viewer loads all four, wheels move |
| Validator | All four files pass |
| PC, 1080p, headless Edge | 60 fps, 59.5 1% low, 51 draw calls, 7,608 triangles |
| `?stress` on PC | 29.7 fps over 0.4 min; 284 draw calls, 458,936 triangles |
| Not checked | iPhone, real gamepad, the public build (not republished) |

| Asset | Triangles LOD0 / 1 / 2 | Shipped |
|---|---|---|
| Hatchback | 2,406 / 662 / 218 | 96 KB |
| Autorickshaw | 1,216 / 352 / 140 | 49 KB |
| Vada pav stall | 888 / 296 / 48 | 39 KB |
| Building kit, 12 modules | up to 384 each | 63 KB |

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
