# Living street plan: 200 m with a junction

Planned 2026-12-30. **First slice built the same day** (`?alive`; see `PROGRESS.md` for what is and isn't done). The art direction and existing assets stay as they are (approved by the user).

## Goal

One 200 m Panvel-style street with a junction that feels busy, funny and fair, at 60 FPS on the PC and a stable 30 FPS on the iPhone. The rest of the map is not populated.

## Ground rules

- **Vehicle physics, controls, tuning and map coordinates don't change.** The only allowed edits near them are listed in "Code traps".
- This pulls slices of Phases 4, 5 and 7 forward (D-035). Everything is written so the real map can reuse it.
- The Phase 1 enjoyment gate is still pending. This street is not map work.
- Monsoon is a later milestone.

## Audit (measured 2026-12-30, `?street`, PC)

Sampled once a second along the drive. **The numbers reported after the art upgrade (74 draw calls, 393k triangles) were read at the end of the run, facing the end of the street. They were wrong as a description of the street.**

| Where | Draw calls | Triangles, with shadow pass | Mobile budget |
|---|---|---|---|
| Spawn | 200 | 969k | 300 / 450k |
| Worst, about 3 s in | 219 | 1,148k | 2.6 times over on triangles |
| End of street | 75 | 412k | |

PC: 57 FPS in this run (60 in the earlier one). Phone-sized window with the mobile tier: 28-29 of 30 on the PC's GPU. No phone run. Test track, mobile tier: 78 calls, 62k triangles.

**Where the triangles are.** The kit places 564k triangles on the street; the shadow pass draws most of them again.

| Module | Placed | Triangles |
|---|---|---|
| Balcony | 62 | 112k |
| Shop front | 43 | 103k |
| Box grill | 62 | 74k |
| Window | 63 | 61k |
| Footpath tile | 100 | 49k |
| Shutter | 28 | 38k |
| Parapet | 82 | 32k |
| Everything else | - | 95k |

Player car on screen: about 29k (body 13k, four wheels 14k, panels). Textures: about 77 MB; the same sets are stored in several GLBs.

## Budget for the new street

Worst view anywhere on the street, counted by `renderer.info` (includes shadows).

| Mobile (30 FPS) | Triangles | Draw calls |
|---|---|---|
| Buildings, road, fixed props | 200k | 90 |
| Player car | 16k | 20 |
| Traffic, 10 vehicles | 60k | 30 |
| People and dogs, 28 | 45k | 12 |
| Trees, sky, skyline, dust | 40k | 20 |
| Shadow pass (simple casters only) | 50k | 28 |
| **Total** | **411k** (cap 450k) | **200** (cap 300) |

Texture memory 130 MB or less. Traffic plus crowd logic 2 ms per tick or less on the PC. PC: 900k triangles, 350 draw calls, 1% low 55 or better.

## Techniques

| Need | Method |
|---|---|
| Building cost | LOD1 and LOD2 per module; merge in 25 m grid cells, not 50 m strips |
| Shadow cost | Separate low-detail casters; grills, wires and small props cast none |
| People | GPU instancing with baked vertex animation; shader in `src/render/shaders/` |
| Repeated props and parked two-wheelers | `InstancedMesh` |
| Moving things | Fixed pools made at load; no allocation per tick or frame |
| Activation | Full logic within 60 m (mobile) or 90 m (PC); cheap follow beyond; recycle out of sight |
| Textures | One shared texture library loaded once; characters use vertex colour only. KTX2 later (the encoder download needs approval) |

LOD triangles (0 / 1 / 2): pedestrian 1.2k / 500 / 150; dog 900 / 350 / 120; scooter with rider 4k / 1.5k / 400; bus 9k / 3.5k / 800; tree 1.5k / 500 / billboard.

## The street

Invented layout, Panvel flavour. Left-hand traffic. Carriageway 10 m, footpaths 2.7 m, 200 m long north-south, crossroad about 100 m along with 50 m arms ending in barricades. Lanes continue 60 m past each end, out of sight, so vehicles never appear in view.

| Zone | Contents |
|---|---|
| South, 0-70 m | Spawn, market, vada pav and tea stalls, parked scooters and motorcycles, customers |
| Junction, 70-130 m | Rickshaw stand, small roadside temple, fictional civic banners, zebra crossing, manholes |
| North, 130-200 m | Bus stop under a banyan, coconut palms, construction site with workers, patched road, station approach with "पनवेल रेल्वे स्थानक" direction board |
| Distance | Hill and tower silhouettes, haze, clouds |

The station approach is a stylised look until there are local photos.

A real candidate for later: the five-way node on Panvel Station Road at x -130.6, z 66.8 (147 m from the station), 6 m roads by estimate. Using it now would be map work.

## Behaviour and fairness

| Rule | Value |
|---|---|
| Vehicles appear | Never within 80 m or in view |
| Wrong-side rider | At most one per 60 s; visible 3 s before reaching the player; horn and subtitle; at least 2.2 m stays free |
| Pedestrian starts crossing | Only if the player is more than 3 s away |
| Rickshaw stopping | Signals 1.5 s first, stops at the kerb, never blocks both lanes |
| Bus | Pulls into the stop, waits 4-8 s, leaves when clear |
| Motorcycle filtering | Only with 0.6 m clearance each side |
| Horn (H key, existing input) | Vehicle ahead moves over or honks back; 2 s cooldown |
| Dogs and people | **Can never be hit.** They step, hop or scatter away; no collision body against the player |
| Street events | One at a time, 45 s apart at least, always leave a way through: handcart crossing, rickshaw U-turn, spilled crates |
| Randomness | Seeded (`core/rng.ts`), so a run can be replayed in tests |

## Personality and content rules

- Subtitles only, following `MEME_ENGINE.md` timing. About 40 lines: near miss, horn, crash, wrong side, dog, stall, bus.
- Samples: "Arre mirror toh chhod de!", "बघून चालव भावा!" (drive carefully, brother), "Itni jaldi mein toh pizza bhi nahi aata."
- Stickers: "Horn OK Please", "EMI चालू आहे, ठोकू नका" (loan running, please don't hit), "आईचा आशीर्वाद".
- Banners are fictional civic greetings (a birthday wish for an invented "Bhau"). **No parties, symbols, party colours or real people.**
- The temple is respectful scenery: no jokes, gags or damage.
- Humour aims at the player, traffic and fate. Vendors and municipal workers are never the joke.
- A fluent Marathi reader checks every line and sign.

## Code traps (fix before adding anything that moves)

| Trap | Where | Fix |
|---|---|---|
| Wheel rays have no group filter, so the car could ride on a vehicle or dog | `physics/world.ts` `raycast` | Hit static geometry only |
| Camera sweep has none either, so a bus behind would yank the camera in | `physics/world.ts` `sphereCast` | Same |
| Only static and player collision groups exist | `GROUP` | Add traffic |
| A moving kinematic body has infinite mass and would throw the car | traffic | Turn it dynamic with its own mass just before contact |
| Reset or recovery could place the car inside traffic | `vehicle.reset` callers | Traffic clears a 10 m radius on teleport |
| Street merging assumes one straight road | `render/street.ts` | New layout format with segments and cells |

These touch query filters only. Handling values and the vehicle model stay untouched.

## Phases and Sonnet tasks

Each phase ends with: `check`, `test`, `test:e2e`, `build` and `assets:check` pass; the benchmark run before and after; `PROGRESS.md` updated; a stop for the user's look. No commit or publish unless asked.

### S0. Honest benchmark

| Task | Files | Accept when |
|---|---|---|
| S0.1 `tools/bench.mjs`: fixed camera poses every 10 m plus the scripted drive; report worst and average triangles, calls, FPS, 1% low, tick, texture MB | `tools/`, `debug/` | Reproduces the audit within 5%; fails when a budget is exceeded |
| S0.2 `?bench` overlay on the phone with a 15-minute summary | `main.ts`, `debug/` | One screenshot gives average, lowest, worst view |
| S0.3 Record a driving trace with traffic off as the physics baseline | `tests/sim/` | Same inputs give the same end pose |

### S1. Get under budget (current 150 m street)

| Task | Accept when |
|---|---|
| S1.1 Kit LOD1 and LOD2; 25 m cells | Looks the same from the chase camera at 0-40 m |
| S1.2 Shadow casters split from visible meshes | Shadow pass 50k or less |
| S1.3 Mobile car LOD0 under 14k | Same silhouette at chase distance |
| S1.4 Shared textures across GLBs | No set uploaded twice |
| S1.5 iPhone, 15 minutes (needs the user) | Average 30, lowest half-second 24 or better |

**Gate:** worst mobile view 300k or less, leaving room for life. Don't start S4 or S5 until it passes.

### S2. Layout and junction (grey boxes)

| Task | Files | Accept when |
|---|---|---|
| S2.1 Layout format: road segments, footpaths, lanes, plots, points of interest, in the map graph's edge shape | `content/streets/alive.json`, `world/street.ts` | Unit tests: lanes connected, left-hand, no dead ends |
| S2.2 Colliders and grey render; `?alive` mode; old `?street` kept | `world/`, `render/`, `main.ts` | Drive every arm; no snags; physics trace unchanged |
| S2.3 Query filters and collision groups | `physics/world.ts` | All existing tests pass unchanged |

**Stop:** the user drives the grey junction.

### S3. Environment

| Task | Accept when |
|---|---|
| S3.1 Four shop types, three window types, varied heights (ground+1 to ground+4), per-building tint and texture offset | No two neighbouring bays identical |
| S3.2 Trees (banyan, coconut), bus stop, temple, banners, construction site, station approach, new signs | Each inside its LOD budget; sign text approved |
| S3.3 Potholes and manholes: painted, with rims of 3 cm or less using the existing bump colliders | No change to suspension code; no crash or stuck at any speed |

**Stop:** chase-camera screenshots at five points for approval.

### S4. Traffic (`src/traffic/`, no three imports)

| Task | Accept when |
|---|---|
| S4.1 Lane graph followers with car-following and lateral offset; fixed pool; tick order input, AI, vehicle, step, events | 30 simulated minutes headless: no permanent jam, no overlap |
| S4.2 Junction priority with a timeout | No deadlock over 1,000 seeded runs |
| S4.3 Rickshaws, filtering motorcycles, bus stop, parked two-wheelers, delivery riders | Each behaviour has a headless test |
| S4.4 Contact: dynamic switch, `vehicle.impact` gains the other kind, recovery | A 40 km/h hit gives damage and a sane bounce |
| S4.5 Wrong-side rider and horn reactions; add a touch horn button | Fairness table holds in tests |

Assets first: one scooter with rider approved, then motorcycle, bus, generic car.

### S5. People and dogs (`src/traffic/agents`)

| Task | Accept when |
|---|---|
| S5.1 **Spike:** one script-built person, baked walk animation, 40 instances | One draw call per variant and LOD; frame cost measured; the user approves the look. If it looks toy-like, stop and choose again |
| S5.2 Walk, idle, buy, work routes; vendors, customers, municipal workers, delivery riders | Varied clothes by tint; no one walks through walls |
| S5.3 Dogs with avoidance | 1,000 scripted charges, zero overlaps |

### S6. Personality

| Task | Accept when |
|---|---|
| S6.1 `vehicle.nearMiss` and `traffic.honked` events | Once per pass; seeded test |
| S6.2 Subtitle engine subset and `content/memes/` | Timing and no-repeat limits hold over 10,000 events |
| S6.3 Stickers and street events | Every event leaves a gap; one at a time |
| S6.4 Synth horns and street ambience | Listened to by the user; muted with the sound setting |

### S7. Atmosphere

| Task | Accept when |
|---|---|
| S7.1 Golden-hour sun, sky with clouds, haze, skyline cards | Screenshots approved; 2 calls or fewer for skyline |
| S7.2 Instanced contact shadows for everything moving; pooled road dust | No floating look; dust off on the low tier |

No bloom on mobile. No new post-processing without a measurement.

### S8. Certify

| Task | Accept when |
|---|---|
| S8.1 Benchmark and iPhone 15 minutes, landscape and portrait | Budgets above met on both |
| S8.2 Ten-minute play on each device; fix unfair encounters | The user signs off |
| S8.3 Update docs, backlog (people: fairness, humour, Marathi) | Plan for the next street written |

## Risks

| Risk | Answer |
|---|---|
| Phone budget: already 2.6 times over before any life | S1 comes first and is a gate |
| Script-built people and dogs may look toy-like | S5.1 spike with approval; fallback is a licensed CC0 pack (a download that needs approval) |
| Traffic makes driving worse | Fairness rules; a traffic density setting; compare with an empty road |
| Junction deadlocks | Priority timeout, off-screen removal |
| Scope | Cut order: street events, dogs, construction detail, clouds. Never driving or frame rate |

## Not in this milestone

Monsoon, night, cows, racing, missions, voice recordings, the rest of the map.
