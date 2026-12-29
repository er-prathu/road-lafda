# Master plan

The approved plan (2026-12-29). This file holds the overview, verdicts and risks. Each detailed section lives in one document, linked below, so there is only one copy to keep correct.

## 1. Executive summary

**Build a small, dense, very funny Panvel first, not a big India.** The MVP is one 2 x 2 km district, one excellent car, live traffic, three missions, ghost challenges and a meme engine that reacts to what you do.

Five decisions shape everything:

1. **Driving comes before the map content.** If driving isn't fun on a test track, no amount of Panvel fixes it. (The user later asked to see the real map first; see D-016. The driving gate still applies to all 3D map work.)
2. **The map is a build step, not a runtime feature.**
3. **Every map feature records its source.**
4. **Handcraft what players recognise; generate the rest.**
5. **Challenge links come before multiplayer.**

## 2. Feasibility verdicts

| Idea | Verdict | Approach |
|---|---|---|
| Recognisable Panvel | Feasible | Real roads plus 8-10 handcrafted landmarks; other buildings plausible, not accurate |
| Semi-realistic look at 60 FPS | Feasible with discipline | Baked and stylised lighting; no ray tracing or real-time GI |
| Mobile 30 FPS | Feasible on an iPhone 16 Pro | That is a flagship; test a budget Android before release |
| Panvel to Mumbai at full scale | Impractical now | Later corridor: real route, narrow strip, some stretches skipped by story |
| 12+ cities | Pipeline yes, content no | One district at a time; landmarks are the bottleneck |
| Mumbai Local mission | Feasible | Needs the first map expansion (Khandeshwar is outside the box) |
| Endless Highway | Feasible | Procedural, labelled fictional |
| Eight modes | Too many | MVP: Free Roam, Time Trial, Quick Race, Career |
| Nine vehicles | Too many | MVP: one hero car plus simpler traffic |
| Full damage deformation | Poor value | Swappable dented parts, scratches, smoke |
| Video export | Feasible later | Keep an image-card fallback |
| Imported Reel audio/video | Risky | Local only, never uploaded, excluded from clips by default |
| Real shop names | Avoid | Parody names; real road and public place names are fine |
| Real car designs | Avoid | Original designs, no badges |

Humour targets the player, traffic and fate, never wives, regions, religions or accents.

## 3. Where each part of the plan lives

| Topic | Document |
|---|---|
| Technology choices and versions | `TECH_STACK.md` |
| Engine, loop, systems, events, coordinates, directory structure | `ARCHITECTURE.md` |
| Vision, loop, modes, missions, economy, 13 original mechanics, sharing, MVP scope | `GAME_DESIGN.md` |
| Geographic pipeline | `MAP_PIPELINE.md` |
| Blender workflow and asset budgets | `BLENDER_PIPELINE.md` |
| Driving model and camera | `VEHICLE_PHYSICS.md` |
| Commentary system | `MEME_ENGINE.md` |
| Performance budgets | `PERFORMANCE_BUDGET.md` |
| Phases with acceptance criteria | `ROADMAP.md` |
| Assets and licences | `ASSET_MANIFEST.md` |
| Decisions | `DECISIONS.md` |
| Current state and next task | `PROGRESS.md`, `SONNET_HANDOFF.md` |

## 4. Phase summary

0 foundation and grey-box driving, 1 driving feel (**hard gate**), 2 Panvel pipeline, 3 Blender pipeline, 4 visuals, 5 traffic, 6 racing and challenges, 7 memes and audio, 8 career and garage, 9 MVP release. After the MVP: monsoon and night, replay video, more content, expansion, online features, Mumbai corridor, multiplayer.

## 5. Risk register

| Risk | Likelihood | Solution | Stop signal |
|---|---|---|---|
| Driving isn't fun | Medium | Phase 1 gate, live tuning | No 3D map work until it passes |
| City art overwhelms one developer | High | Modular kit, one finished street, landmark cap | Cut landmarks to 5 |
| Flyover and junction errors | High | Overrides, solver, automated drive | Hand-model the structure |
| Uneven building data | High (measured) | Overture, then procedural infill | Label as approximate |
| iOS runs out of memory | Medium | Strict disposal, KTX2, small radius | Reduce textures first |
| Too many draw calls | Medium | Instancing, merging, budget check | Block the merge |
| Jokes become stale or hurtful | Medium | Cooldowns, silence, varied reviewers | Remove the line |
| Library mismatch | Medium | Exact versions, one upgrade at a time | Stay on known-good versions |
| Map licence mistakes | Low-medium | Separate map licence, credits test | Seek legal advice before selling |
| C: drive fills up | High | Keep caches on E: | Under 5 GB free |
| Later sessions drift from the plan | High | `CLAUDE.md`, `DECISIONS.md`, one phase per session | Stop and record the conflict |

## 6. Choices made on the user's behalf

Voices recorded by the user and friends (subtitles first); free MVP with no ads or purchases; processed map data published under ODbL; Hinglish-led with regular Marathi and optional English. The user can change any of these.
