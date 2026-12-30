# Road Lafda

Browser-based 3D arcade racing in real Panvel, Maharashtra. Serious look, unserious humour.
Tagline: **Race Kam, Lafda Zyada!**

## Start of every session

1. Read `docs/PROGRESS.md`, then `docs/SONNET_HANDOFF.md`.
2. Work only on the current phase. New ideas go to "Later" in `docs/ROADMAP.md`.
3. Read the other docs when the task touches them (index below).
4. If the plan conflicts with reality, stop, explain it to the user, and log the outcome in `docs/DECISIONS.md`.

## Commands

`npm run dev`, `check`, `test`, `test:e2e`, `build`; `npm run map:build`, `map:test`, `map:fetch`; `assets:build`, `assets:check`.
`map:fetch` replaces the data snapshot, so run it only when the user wants newer data.

## Never break these

- Driving feel is the top priority.
- 1 unit = 1 metre. +X east, +Y up, -Z north. A vehicle's nose is -Z in game, +Y in Blender.
- Simulation runs at a fixed 60 Hz. Rendering only reads state and interpolates.
- Simulation code never imports three, preact or audio modules.
- Tuning values and content live in `content/`, not in code.
- No allocations in per-tick or per-frame code. Reuse vectors and pool objects.
- Everything that is loaded must be disposable (geometry, textures, bodies, listeners).
- Custom shaders live only in `src/render/shaders/`.
- Dependencies use exact versions. `three` stays on 0.187.0 until `postprocessing` supports newer.
- Map output is generated. Fix the pipeline or the overrides, never the output files.
- Every map feature keeps its source: `osm`, `overture`, `override`, `inferred` or `procedural`.
- No multiplayer, accounts or backend code before the roadmap reaches it.

## Content and rights

- Use original assets, or licensed ones recorded in `docs/ASSET_MANIFEST.md`.
- No Google Maps, Street View or Earth data. No film clips, celebrity voices, Reel audio or real car badges.
- Use parody names for private shops. Real road and public place names are fine.
- Keep "© OpenStreetMap contributors" visible on the map and credits screens.
- Humour targets the player, traffic and fate, never a group of people.

## Environment

- Windows 10. Shell commands should work in PowerShell 5.1 (no `&&`).
- Use `npm`. For Python use `uv run`; plain `python` is 3.9 and too old for the pipeline.
- Blender 5.3.1 is at `D:\blender\blender.exe` and is not on PATH.
- The C: drive is nearly full. Keep caches, browsers and large files on E:.
- Baseline PC: i5-8400, GTX 1050 Ti 4 GB, 16 GB RAM, 1080p60. Phone: iPhone 16 Pro.

## Before saying "done"

- `npm run check`, `npm test` and `npm run build` pass; `map:test` too if the pipeline changed.
- The change was driven in the browser, and FPS was recorded if rendering or simulation changed.
- `docs/PROGRESS.md` is updated.
- Failures, skipped steps and untested devices are reported plainly.

## Documentation index

| Doc | Read it when |
|---|---|
| `docs/PROGRESS.md` | Always, first |
| `docs/MASTER_PLAN.md` | Overview, feasibility verdicts, risks |
| `docs/SONNET_HANDOFF.md` | Always, for the current phase |
| `docs/ROADMAP.md` | Checking scope or planning the next phase |
| `docs/ARCHITECTURE.md` | Adding a module, event or cross-system call |
| `docs/TECH_STACK.md` | Touching dependencies or tooling |
| `docs/GAME_DESIGN.md` | Missions, economy, modes, tone |
| `docs/VEHICLE_PHYSICS.md` | Anything about driving or the camera |
| `docs/MAP_PIPELINE.md` | Map data, chunks, roads, navigation data |
| `docs/BLENDER_PIPELINE.md` | Creating or exporting models |
| `docs/ALIVE_PLAN.md` | Current milestone: traffic, people, the junction street |
| `docs/ART_PLAN.md` | Art direction, asset upgrades, the `?street` slice |
| `docs/MEME_ENGINE.md` | Commentary, voice lines, subtitles |
| `docs/PERFORMANCE_BUDGET.md` | Rendering, loading, memory |
| `docs/ASSET_MANIFEST.md` | Adding any asset |
| `docs/DECISIONS.md` | Before reversing an earlier choice |
