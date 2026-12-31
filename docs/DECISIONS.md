# Decisions

Newest last. Don't delete entries. To reverse one, add a new entry and start the old decision with "Superseded by D-xxx".

**Columns:** ID, date, decision, reason, consequence.

| ID | Date | Decision | Reason | Consequence |
|---|---|---|---|---|
| D-001 | 2026-12-29 | Driving feel is proven on a test track before any map work | A city can't rescue dull driving | Phase 1 is a hard gate |
| D-002 | 2026-12-29 | Three.js 0.187.0 with WebGLRenderer | `postprocessing` 6.39.6 excludes 0.188; WebGPU has reported slowdowns on many-mesh scenes | Upgrade both packages together |
| D-003 | 2026-12-29 | Custom raycast-wheel model on Rapier | Drifting needs direct control of tyre forces | We own tuning and tests |
| D-004 | 2026-12-29 | Map is generated offline into 250 m chunks | Reproducible, fast to load, no runtime API | Output is never hand-edited |
| D-005 | 2026-12-29 | EPSG:32643 with the station as origin; -Z is north | True metric scale, one zone for the Mumbai-Pune region | Origin shifting needed from Phase 13 |
| D-006 | 2026-12-29 | Flat ground for the MVP; only structures have height | GLO-30 is a 30 m surface model that includes buildings | Terrain moves to Phase 13 |
| D-007 | 2026-12-29 | Replays store transforms, not inputs | Cross-device Rapier determinism is unconfirmed | Slightly larger data |
| D-008 | 2026-12-29 | Every map feature records its source | Most widths and heights are inferred | Reports can show what is verified |
| D-009 | 2026-12-29 | Processed map data published under ODbL; code and art licensed separately | It is probably a derived database | Needs a separate licence file before release; not legal advice |
| D-010 | 2026-12-29 | Subtitles first; voices recorded by the user and friends | No rights problems and no blocking dependency | Voice files are optional per line |
| D-011 | 2026-12-29 | Free MVP, no advertising or purchases | Portfolio project first | No payment code |
| D-012 | 2026-12-29 | Hinglish-led with regular Marathi and optional English translation | Broad reach with local character | Every line needs a translation field |
| D-013 | 2026-12-29 | npm, not pnpm | Already installed | Commit `package-lock.json` |
| D-014 | 2026-12-29 | Challenge links before any multiplayer | Friends can compete without a server | Times are not cheat-proof |
| D-015 | 2026-12-29 | Drive force follows a power curve; gears affect RPM, sound and shift cuts | Easier to tune than a full engine simulation | Gear ratios don't change peak force |
| D-016 | 2026-12-29 | Map data stages and a 2D preview are built before Phase 0 | The user wants to verify the real geography first | 3D map work (meshes, chunks, elevation) still waits for the Phase 1 gate |
| D-017 | 2026-12-29 | Own Overpass fetch and graph builder with shapely, pyproj and networkx; no OSMnx or GeoPandas | Full control of node splitting, clipping, overrides and reproducible output; fewer dependencies | Replaces the OSMnx plan in TECH_STACK |
| D-018 | 2026-12-29 | Preview uses Canvas 2D; three and Rapier are not installed yet | Install only what a milestone needs | Phase 0 installs them |
| D-019 | 2026-12-29 | OSM snapshot and generated map files live in the repository | Builds work offline and are reviewable | About 5 MB; snapshot is checksummed and line endings are fixed |
| D-020 | 2026-12-29 | Browser tests use the installed Microsoft Edge | No browser download; C: is nearly full | CI elsewhere would need another channel |
| D-021 | 2026-12-29 | Vehicle uses continuous forces and reads all wheel velocities first | Impulses caused false velocity and slope creep; sequential reads pulled the car sideways | AI vehicles must follow the same pattern |
| D-022 | 2026-12-29 | The game is `index.html`; the map preview is `map.html` | Both stay usable | Preview code is not in the game bundle |
| D-023 | 2026-12-29 | Handbrake test turns in, straightens the wheels, then pulls; also compares with no handbrake | With steering held, front slip includes the steer angle, so the old scenario did not measure rear slide | The pass condition (rear slip above front) is unchanged |
| D-024 | 2026-12-29 | Drift hold is a damped controller toward a steering-set angle, and counter-steer acts from 12 degrees | A fixed push spins the car with a keyboard held into the turn | Values are in `hatchback.json` under `drift` |
| D-025 | 2026-12-29 | B repairs damage on the test track | There is no garage yet | Removed or moved when the garage arrives |
| D-026 | 2026-12-29 | Touch screens start on the Mobile tier, others on High; frame rate then adjusts scale and shadows | Simpler than a startup benchmark for two known devices | Add the benchmark before release |
| D-027 | 2026-12-29 | Test the iPhone over the local network first | HTTPS preview means publishing the game | Ask before hosting |
| D-028 | 2026-12-29 | Phone controls: captured pads with slide-between-buttons; gas carries into nitro and drift; brake overrides | Two-thumb play | Rules in `ui/touch/controls.ts`, values in `content/touch.json` |
| D-029 | 2026-12-29 | Phone reverse takes about 0.5 s, done in the touch layer | The gearbox and keyboard behaviour stay unchanged | Keyboard still reverses after 0.25 s |
| D-030 | 2026-12-30 | Start Phase 3 while the Phase 1 enjoyment test is pending | User asked for the next independent milestone; Phase 3 depends only on Phase 0, Phase 2 is behind the gate | Phase 1 stays unapproved |
| D-031 | 2026-12-30 | First assets use flat material colours: no UVs, textures or KTX2 | Readable low-poly look, files under 100 KB; a KTX2 encoder also needs approval | Revisit if the user wants more detail |
| D-032 | 2026-12-30 | Assets are built by background Blender scripts and compressed with glTF-Transform libraries (not the CLI) and Meshopt, without quantisation | Reproducible with one command; quantisation would move wheel pivots | `blender/exports/` and `sources/` are generated and not committed |
| D-033 | 2026-12-30 | Art direction moves to semi-realistic; judged on an invented 150 m street (`?street`) | User request; flat low-poly looked like a toy | Replaces D-031's flat colours; map work stays gated |
| D-034 | 2026-12-30 | Generated 512 px PBR textures and per-vertex colour, occlusion and dirt; budgets: stall 12k/1.5k/300, kit modules 2.5k, materials 8-10 per file; hatchback materials 8 | Detail the old budgets couldn't hold; validator still enforces limits | Mobile triangle headroom is small; see `ART_PLAN.md` |
| D-035 | 2026-12-30 | Next milestone is a living 200 m invented street with a junction: slices of Phases 4, 5 and 7 ahead of Phases 2 and 6. Performance is fixed first | User approved the look and asked for street life; the current street is over the mobile budget | Planned in `ALIVE_PLAN.md`; physics and map coordinates unchanged; map work stays gated |

D-009 to D-012 were chosen on the user's behalf. The user was told and can change them.
| D-036 | 2026-12-30 | Triangle budgets: building kit LOD0/1/2 2.5k/1.2k/500, street props 2.5k/900/300, person 1.5k/700/350 | A banyan and shape-keyed person don't fit the old limits; measured scene stays inside the caps | A real phone run fails |
| D-037 | 2026-12-30 | Traffic follows fixed lane polylines, is kinematic until a hit is about to happen, then dynamic at 450 kg; wheel and camera rays ignore it; the person has no collider and is pushed clear | Predictable and cheap for one junction; people can never be hit; driving tuning unchanged | Real map graph (Phase 7) needs routing |
| D-038 | 2026-12-30 | Keep 24 m batch cells; accept 232 draw calls on phones (plan 200, cap 300). Goods tempo budget 8k/3k/700 | Larger cells cut calls but passed the 450k triangle cap | A real phone run misses 30 fps |
| D-039 | 2026-12-31 | First mission (checkpoint time trial) built on the invented street ahead of roadmap Phase 6, at the user's request; traffic gains lanes, kinds and surprises; race bonuses are time credits | The user chose to enrich the junction while map work stays gated | Route or limit fails human play |
| D-040 | 2026-12-31 | Meme dialogue is recorded audio only: no TTS or generated voice. Only recordings cleared for public use are shipped; players' imports stay in their browser | The user rejected the device voice; Reel and film audio cannot be published | A voice pack is commissioned or licensed |
| D-041 | 2026-12-31 | MemeEffect-382K is used for discovery only; a dataset licence is never treated as permission for a recording | Scraped user uploads under an NC-ND research licence | An owner grants written permission |
| D-042 | 2026-12-31 | Ten AI-generated voice samples made for the game are bundled for local testing. This replaces the 'no generated voice' part of D-040; the user approved publishing them on 2026-12-31 | The user supplied and approved them | The user rejects the voices, or the generating tool's terms turn out to forbid it |
