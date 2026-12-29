# Roadmap

One phase at a time. **MVP = Phases 0-9.**

## Rules for every phase

**Completion conditions, in addition to each phase's own:**
- Type check, tests and production build pass.
- Performance is measured and logged.
- `PROGRESS.md` is updated and `SONNET_HANDOFF.md` is rewritten for the next phase.
- The user has played it and approved.
- Work is committed when the user asks.

**Scope control:** a new idea goes to "Later". It enters the MVP only if something of equal size leaves.

**If a phase stalls:** cut content first, visual quality second, and driving feel never.

---

## Milestone M1: real map preview (built 2026-12-29, awaiting the user's check)

- **Objective:** verify real Panvel geography in the browser before any 3D work.
- **Includes:** project setup; Phase 2 stages 1-5 and 10; interactive 2D preview.
- **Acceptance:** roads, names, junctions, buildings, rail, water, start position, statistics, coordinates and connectivity check; pan and zoom; no fictional data.
- **Complete when:** the user confirms the geography or lists corrections.

---

## Phase 0: Foundation and grey-box driving (built 2026-12-29, awaiting approval)

- **Objective:** drive a box car around a test track in the browser.
- **Dependencies:** none.
- **Files:** root configuration; `src/core`, `physics`, `vehicle`, `input`, `camera`, `render`, `debug`; `src/world/testTrack.ts`; `content/vehicles/hatchback.json`; tests.
- **Strategy:** fixed loop, raycast wheels, live tuning.
- **Assets:** primitives only.
- **Acceptance:** every target in `SONNET_HANDOFF.md`.
- **Testing:** headless physics tests; 10-minute manual drive.
- **Performance:** 60 FPS at 1080p; physics under 1 ms per tick.
- **Risks:** jitter, unstable suspension, package incompatibility.
- **Complete when:** the user drives for 10 minutes without a physics failure.

## Phase 1: Driving feel and phone check (hard gate)

- **Objective:** make driving fun before adding content.
- **Dependencies:** Phase 0.
- **Files:** `vehicle/drift.ts`, `nitro.ts`, `damage.ts`, `recovery.ts`; `ui/touch/`; `render/quality.ts`; `audio/engineSynth.ts`; config schema.
- **Strategy:** tune with telemetry; compare saved presets without knowing which is which.
- **Assets:** improved placeholder car, skid and dust sprites.
- **Acceptance:** a controlled 3 s drift is learnable in 5 minutes; at least 3 of 4 outside testers want another lap; two touch layouts tried.
- **Testing:** keyboard, gamepad, touch; iPhone through an HTTPS preview.
- **Performance:** an artificial scene at the full mobile budget holds 30 FPS for 15 minutes.
- **Risks:** poor touch steering; endless tuning (limit it to three feedback rounds, then decide).
- **Complete when:** the user says it is fun. No map work before this.

## Phase 2: Panvel map pipeline

- **Objective:** drive real Panvel in grey boxes.
- **Dependencies:** Phase 1.
- **Files:** `pipeline/**`; `src/world/graph.ts`, `streaming.ts`; `src/render/chunks.ts`; `tests/sim/mapDrive.test.ts`.
- **Strategy:** (stages 1-5 and 10 were done in M1) add stages 6, 7 and 9 with extruded building boxes; hand-check the 20 busiest junctions.
- **Assets:** OSM snapshot, overrides, Overture comparison.
- **Acceptance:** drive station -> flyover -> New Panvel -> station without gaps; identical output from identical input; at least 90% of road length reachable both ways.
- **Testing:** pipeline unit tests; automated drive over main roads; preview compared with OSM.
- **Performance:** chunk sizes within budget; no frame over 50 ms.
- **Risks:** messy junctions; flyover heights; uneven buildings.
- **Complete when:** a Panvel local recognises three places from grey boxes.

## Phase 3: Blender asset pipeline

- **Objective:** prove asset creation from brief to game.
- **Dependencies:** Phase 0; best after Phase 1.
- **Files:** `blender/scripts/**`, `blender/sources/**`, `tools/optimize-assets.ts`, `src/render/assets.ts`, `src/debug/assetViewer.ts`.
- **Strategy:** finish one hero asset completely before making more.
- **Assets:** hatchback, rickshaw, building kit v1, vada pav stall.
- **Acceptance:** validator passes; wheels steer and spin correctly; the user approves the look.
- **Testing:** deliberately broken files must fail validation; turntable review.
- **Performance:** budgets in `BLENDER_PIPELINE.md`.
- **Risks:** inconsistent MCP results; scripts and saved sources limit this.
- **Complete when:** one command rebuilds every GLB.

## Phase 4: Panvel visuals

- **Objective:** reach the final look on one street, then spread it.
- **Dependencies:** Phases 2 and 3.
- **Files:** pipeline populate stage; `render/instancing.ts`, `sky.ts`, `effects.ts`, `shaders/**`.
- **Strategy:** finish 300 m outside the station to release quality first.
- **Assets:** station, flyover details, stalls, shops, poles, wires, trees, sign atlas.
- **Acceptance:** locals recognise the station street from a screenshot; day and sunset work.
- **Testing:** fixed-camera screenshots at every quality tier.
- **Performance:** the full budget table, measured on PC and phone.
- **Risks:** the largest art workload. Cut to 5 landmarks before cutting frame rate.
- **Complete when:** a full crossing holds target FPS.

## Phase 5: Traffic

- **Objective:** believable, funny, avoidable chaos.
- **Dependencies:** Phases 2 and 3.
- **Files:** `traffic/laneGraph.ts`, `follower.ts`, `spawner.ts`, `junctions.ts`, `personalities.ts`, `horn.ts`.
- **Strategy:** car-following with sideways movement inside the lane; vehicles become physical only when hit.
- **Assets:** scooter, bus, truck, generic car, plus the rickshaw.
- **Acceptance:** no permanent jam near the player for 10 minutes; no visible spawning within 80 m.
- **Testing:** 30 simulated minutes headless; crash and horn tests.
- **Performance:** AI under 1.5 ms per tick on PC, 3 ms on mobile.
- **Risks:** junction deadlocks. Use timed priority and off-screen removal.
- **Complete when:** testers prefer driving with traffic to an empty road.

## Phase 6: Racing and challenges

- **Objective:** a competitive loop.
- **Dependencies:** Phase 5.
- **Files:** `race/**`, `world/navigation.ts`, `replay/recorder.ts`, `replay/ghost.ts`, `ui/hud/**`, `content/races/**`.
- **Strategy:** checkpoints from the road graph; three opponents using player physics.
- **Assets:** checkpoint and arrow effects, HUD icons, font.
- **Acceptance:** 3 Time Trials and 2 Quick Races; a link opens the same challenge on another device; opponents finish 19 of 20 runs.
- **Testing:** routing, altered links, ghost timing, minimap.
- **Performance:** opponents under 1 ms per tick together.
- **Risks:** stuck opponents. Reuse player recovery.
- **Complete when:** a friend receives and beats the user's time.

## Phase 7: Meme engine and audio

- **Objective:** make the game laugh at you at the right moment.
- **Dependencies:** Phases 1, 5 and 6.
- **Files:** `memes/**`, `audio/**`, `ui/subtitles.ts`, `content/memes/**`, `tools/check-content.ts`.
- **Strategy:** `MEME_ENGINE.md`; finish subtitles before voices.
- **Assets:** about 150 lines, 60 recordings, engine, horn, crash and ambience sounds.
- **Acceptance:** all repetition and timing limits hold; Halka, Normal and Full Lafda feel different.
- **Testing:** 10,000 seeded events; fluent Marathi and Hindi review.
- **Performance:** under 0.2 ms average.
- **Risks:** annoying repetition; late recordings (subtitles can ship alone).
- **Complete when:** testers don't mute it during 20 minutes.

## Phase 8: Career slice and garage

- **Objective:** a reason to return.
- **Dependencies:** Phases 6 and 7.
- **Files:** `missions/**`, `economy/**`, `save/**`, `ui/garage/**`, `ui/menus/**`, `content/missions/**`, `content/economy.json`.
- **Strategy:** three missions built only from data, plus the "Bas 5 minute" bluff and personality card.
- **Assets:** garage, portraits, upgrade visuals.
- **Acceptance:** first upgrade within 15-20 minutes; saves survive refresh and a version change.
- **Testing:** economy simulation, damaged save, mission restart, full save export and import.
- **Performance:** garage opens within 2 s.
- **Risks:** grind, or mission code becoming special cases.
- **Complete when:** a new player finishes all three missions without help.
- **Stretch:** Parking boss fight, only if everything above passes.

## Phase 9: MVP release

- **Objective:** ship publicly.
- **Dependencies:** Phases 0-8.
- **Files:** onboarding, settings, credits, error screen, web app manifest, hosting configuration, README, licence files.
- **Strategy:** feature freeze; bugs, balance and loading only.
- **Assets:** icon, title screen, share image, trailer.
- **Acceptance:** works in current Chrome, Edge, Firefox and Safari; attribution visible; 10 outside testers finish mission 1.
- **Testing:** 30-minute session, slow network, budget Android, interrupted audio, screen rotation.
- **Performance:** every budget passes.
- **Risks:** iOS memory reloads. Reduce textures, then the chunk ring.
- **Complete when:** the public URL is live, with no known crash or lost-save bug. Publishing needs the user's explicit approval.

---

## After the MVP

Write the full ten-part plan when each phase starts.

| Phase | Content | Start only if |
|---|---|---|
| 10 | Monsoon, wet roads, night | MVP is stable |
| 11 | Lafda Replay and vertical video | Replay data works well |
| 12 | More player vehicles, power-ups, missions 4-6, Drift and Lafda modes, horn language, insurance, jugaad | Player feedback supports it |
| 13 | Khandeshwar corridor, more New Panvel, terrain, origin shifting, Mumbai Local | A new area needs no pipeline code change |
| 14 | Online ghosts, daily challenges, leaderboards | Enough players return |
| 15 | Navi Mumbai corridor, Endless Highway, Panvel to Mumbai | Phase 13 meets its budgets |
| 16 | Multiplayer prototype | Separate budget and design |

**Panvel to Mumbai** covers the real route with only the road and a narrow strip built. Some stretches are skipped by story scenes. A continuous full-scale city is not planned.

**Expansion order:** Old Panvel, New Panvel and Khanda Colony -> Kalamboli and Kharghar -> Belapur, Nerul and Vashi -> Atal Setu -> selected Mumbai districts -> Lonavala -> Pune.

## Later (unscheduled ideas)

- Baraat jam rhythm event
- Seat-count chaos
- WebGPU renderer trial
- Rideable motorcycle or scooter
- Custom audio and video imports
- Photo mode
