# Architecture

## Layers

```text
content (JSON) + assets (GLB/KTX2) + world (chunks)
                  |
core -> physics -> vehicle / traffic / world -> gameplay -> presentation
```

| Layer | Folders | May import |
|---|---|---|
| Core | `core` | Nothing from the game |
| Simulation | `physics`, `vehicle`, `traffic`, `world` (graph, navigation, streaming decisions) | Core and other simulation code |
| Gameplay | `race`, `missions`, `economy`, `replay`, `save` | Core and simulation |
| Presentation | `render`, `camera`, `audio`, `memes`, `ui`, `debug` | Everything below; read-only |

- Simulation never imports `three`, `preact` or audio modules. It uses small vector types from `core/math`.
- `input` produces plain `DriveInput` data and depends only on core and vehicle types.
- `world` is split: decisions and graph data are simulation; mesh creation lives in `render`.
- `debug` may write tuning values. It is the only presentation code allowed to change simulation configuration.
- Slow motion is requested through the clock (`core/clock.setTimeScale`), not by editing state.
- `src/main.ts` is the only place that wires systems together.

## Game loop

- Fixed 60 Hz simulation. Rendering interpolates between the previous and current state.
- At most 4 catch-up ticks per frame; then drop the remaining time.
- Slow motion scales elapsed time entering the accumulator. The tick length never changes.
- Cap rendering at 60 FPS. On hidden tabs, pause and reset the accumulator.

**Tick order:** input -> AI -> vehicle forces -> physics step -> collision events -> gameplay rules -> state snapshot -> event delivery.

**Frame order:** interpolate -> camera -> streaming (2 ms limit) -> audio -> HUD -> render.

## Coordinates

| Item | Rule |
|---|---|
| Units | Metres, kilograms, seconds; radians internally |
| Axes | +X east, +Y up, -Z north |
| Vehicle | Nose -Z, right +X, origin at ground level midway between axles |
| Projection | EPSG:32643, relative to the region origin |
| Panvel origin | 18.9894239 N, 73.1226950 E (OSM station node) |
| Origin shift | Required from Phase 13 when the player is over 4 km from the current origin |

UTM grid north differs from true north by about 0.6 degrees at Panvel. Ignore it in gameplay.

## Main data shapes

| Type | Fields |
|---|---|
| `DriveInput` | `steer` -1..1, `throttle` 0..1, `brake` 0..1, `handbrake`, `nitro`, `horn`, `recover` |
| `VehicleState` | position, rotation, linear/angular velocity, speed, rpm, gear, slip, `wheels[4]`, damage, airborne |
| `WheelState` | contact, compression, load, longitudinal slip, slip angle, spin, steer, surface |
| `VehicleConfig` | See `VEHICLE_PHYSICS.md` |

## System interface

Each system offers only the methods it needs from: `init()`, `tick(dt)`, `frame(alpha, dt)`, `dispose()`. There is no base class.

## Events

Events are queued during a tick and delivered at its end, so listeners never change a simulation mid-step. Each has `tick`, `position` where relevant, and `severity` (0..1) where relevant.

| Event | Extra details | From phase |
|---|---|---|
| `vehicle.impact` | speedChange, severity, zone, x, z (vehicle and other kind added with traffic) | 0 |
| `vehicle.airborne` | duration, height | 0 |
| `vehicle.recovered` | x, z | 0 |
| `vehicle.damaged` | zone, stage | 1 |
| `vehicle.stuck` | vehicle | 1 |
| `vehicle.drift` | phase (start/end), duration, angle | 1 |
| `vehicle.nitro` | phase | 1 |
| `world.chunkReady`, `world.chunkRemoved` | chunk ID | 2 |
| `vehicle.nearMiss` | gap, closing speed, other kind | 5 |
| `traffic.honked` | by, pattern | 5 |
| `nav.wrongTurn` | route, distance | 6 |
| `race.started`, `race.checkpoint`, `race.finished` | position, time | 6 |
| `mission.started`, `mission.objective`, `mission.ended` | mission, result | 8 |
| `economy.changed` | amount, reason, balance | 8 |

Adding or changing an event requires updating this table.

## Systems

| System | Design |
|---|---|
| Physics | One Rapier world. Groups: static, player, traffic, prop, trigger. CCD on the player |
| Vehicle | Config + inputs -> forces. The player and AI racers share this code |
| Camera | Chase, hood, orbit/photo; replay director in Phase 11 |
| Input | Keyboard, gamepad and touch all produce `DriveInput` |
| Assets | Manifest IDs, reference counts, explicit disposal |
| Streaming | 250 m chunks; full detail within 1 ring, lower detail in rings 2-3; unload one ring later than load |
| Traffic | Lane-graph followers; near ones have collision, far ones are visual |
| Opponents | Route line plus throttle/steer controller; mild, capped catch-up |
| Navigation | A* over directed edges with turn penalties; reroute after 3 s off-route |
| Missions | JSON state machine: objectives, triggers, timers, failure, rewards |
| Memes | See `MEME_ENGINE.md` |
| Audio | Buses: engine, world, voice, UI, music. Voice ducks others. Unlock on first tap |
| Economy | Pure functions over a ledger of entries |
| Save | Versioned IndexedDB, migrations, two backup slots, export/import file |
| Replay | Quantised transforms at 20 Hz, never inputs |
| UI | HUD updates the DOM directly; menus use Preact; minimap uses canvas |

**Why replay stores positions:** Rapier's determinism across browsers and devices was not confirmed. Tests may check repeatability on one machine only.

## Traffic levels

| Level | Distance | Behaviour |
|---|---|---|
| Physical | Hit by or about to hit the player | Dynamic body |
| Near | Up to 80 m | Kinematic collision, full AI |
| Mid | 80-250 m | No collision, simple following |
| Gone | Beyond 250 m | Recycled out of sight |

The caps per quality tier are in `PERFORMANCE_BUDGET.md`.

## Multiplayer readiness

Build nothing now. Keep input and state serialisable, give entities stable IDs, and keep simulation separate from rendering. That is enough.

## Directory structure

```text
road-lafda/
|- CLAUDE.md  README.md  package.json  vite.config.ts  tsconfig.json
|- docs/
|- src/
|  |- main.ts
|  |- core/      loop, clock, events, rng, math
|  |- physics/   Rapier wrapper, groups, queries
|  |- vehicle/   model, tyre, suspension, drivetrain, drift, damage
|  |- input/  camera/
|  |- render/    scene, quality, instancing, shaders/
|  |- world/     graph, navigation, streaming, test track
|  |- traffic/  race/  missions/  economy/  save/  replay/
|  |- memes/  audio/  ui/
|  |- debug/     tuning panel, telemetry, asset viewer
|- src/debug/mapPreview/   M1 map viewer (current entry point)
|- src/world/mapTypes.ts, geo.ts   map file shapes and helpers
|- content/      vehicles, missions, memes, races, economy
|- public/assets/  public/world/panvel/
|- pipeline/     Python: roadlafda_map/ regions/ overrides/ snapshots/ tests/
|- blender/      sources/ (LFS), scripts/, exports/
|- tools/        asset optimisation, content and budget checks
|- tests/        unit/ sim/ e2e/
```

Create folders only when a phase needs them.
