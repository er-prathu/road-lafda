# Handoff: Phase 0, foundation and grey-box driving

This is everything needed for Phase 0. `VEHICLE_PHYSICS.md` has further detail.

## Current state

**Phase 0 is built and tested; only the user's 10-minute drive and approval remain.** See `PROGRESS.md`. Do not rebuild it. After approval, replace this file with the Phase 1 handoff. The text below is the Phase 0 specification.

Milestone M1 (map preview) is built. **Before Phase 0, ask whether the user has checked the map and has corrections.** Corrections go in `pipeline/overrides/panvel.yaml`, then `npm run map:build`.

Already in the repo: package.json, strict tsconfig, Vite, Vitest, Playwright, ignore files, README, and `src/world/`. Keep the map preview working: when the game takes over `src/main.ts`, serve the preview at `?map` or a second HTML page. `tsconfig` includes `node` types for tests, so still keep Node APIs out of `src/`.

## Goal

`npm run dev` opens a test track where a box car drives, slides, brakes and recovers, with live tuning.

**Do not build:** Panvel, Blender models, traffic, menus, sound, touch controls, damage, working nitro or post effects.

## Project in brief

Road Lafda is a browser arcade racer in real Panvel. It uses Three.js for rendering and Rapier for physics. Driving feel is the top priority, and this phase proves the base.

**Fixed rules**
- Metres, kilograms, seconds. +X east, +Y up, -Z north. The car's nose is -Z.
- Physics runs at exactly 60 Hz. Rendering interpolates and never changes state.
- `core`, `physics`, `vehicle` and `world` must not import `three`.
- Tuning values live in `content/vehicles/hatchback.json`.
- No allocation inside tick or frame code.

## Step 1: Scaffold

1. Ask the user before installing. C: had only 8.7 GB free, so for this shell set:

```powershell
$env:npm_config_cache = 'E:\dev-cache\npm'; $env:PLAYWRIGHT_BROWSERS_PATH = 'E:\dev-cache\playwright'
```

2. Add the missing exact versions (the development tools are already installed):

| Type | Packages |
|---|---|
| Runtime | `three@0.187.0`, `@dimforge/rapier3d-compat@0.21.0` |
| Development | `@types/three` for 0.187 |

3. Scripts, TypeScript settings, ignore files and README already exist.

These versions haven't been tested together. If one fails, use the nearest working version and log it in `DECISIONS.md`.

**Check:** an empty 3D scene renders, and `check`, `test` and `build` pass.

## Step 2: Files

| File | Responsibility |
|---|---|
| `src/main.ts` | Creates and connects everything |
| `src/core/loop.ts` | Accumulator; 60 Hz ticks; at most 4 per frame; interpolation value |
| `src/core/events.ts` | Typed queue, delivered at the end of a tick |
| `src/core/rng.ts` | Seeded random numbers |
| `src/core/math.ts` | Small vector and quaternion functions that write into an output object |
| `src/physics/world.ts` | Rapier setup, collision groups, raycast, disposal |
| `src/vehicle/types.ts` | `VehicleConfig`, `DriveInput`, `VehicleState`, `WheelState` |
| `src/vehicle/suspension.ts` | Pure spring and damper function |
| `src/vehicle/tyre.ts` | Pure slip-to-force functions with the combined limit |
| `src/vehicle/drivetrain.ts` | Gears, RPM, drive force, drag |
| `src/vehicle/vehicle.ts` | Runs the vehicle tick on one body |
| `src/input/keyboard.ts`, `gamepad.ts`, `input.ts` | Combine devices into one `DriveInput` |
| `src/camera/chase.ts` | Chase camera |
| `src/render/scene.ts` | Renderer, light, track and car meshes, interpolation |
| `src/world/testTrack.ts` | Track shapes as plain data, used by both physics and rendering |
| `src/debug/panel.ts`, `telemetry.ts` | Sliders, presets, FPS and forces |
| `content/vehicles/hatchback.json` | Values below |

**Test track:** 300 x 300 m flat pad, 600 m oval, slalom at 18 m spacing, 5 cm and 10 cm bumps, 10-degree ramp with a landing area, low-grip strip (0.65), and walls.

## Step 3: Starter car values

| Parameter | Value |
|---|---|
| Mass; wheelbase; track; centre of mass height | 780 kg; 2.35 m; 1.30 m; 0.45 m |
| Collider | 1.45 x 1.05 x 3.35 m; underside 0.20 m above ground |
| Wheel radius | 0.27 m |
| Spring; damper; travel; anti-roll | 25,000 N/m; 2,650 N s/m; 0.18 m; 8,000 N/m |
| Drive | Front wheels; 3,400 N peak; 42 kW; 1,800 N reverse, 30 km/h limit |
| Overall gear ratios | 14.5, 8.9, 6.4, 5.2, 4.5 |
| Shifts | Up 5,800 rpm; down 2,600 rpm; 150 ms cut; at least 400 ms apart |
| Brakes | 1.0 g total, 60% front |
| Steering | 34 degrees at rest -> 7 degrees at 130 km/h |
| Tyres | Grip 1.10; peak at 8 degrees; 75% from 25 degrees |
| Handbrake | Rear side grip 45%, recovering over 0.35 s |
| Drag; rolling resistance | 0.84 x speed^2; 0.012 x weight |
| Tyre force height | 60% of the way from contact point to centre of mass |

A simple non-Rapier simulation of these gave 0-100 in 11.6 s, top speed 129 km/h and 37.5 m braking.

## Step 4: Vehicle tick, in order

1. Smooth the inputs: steering turns in over 0.12 s and returns over 0.08 s.
2. Raycast down from each wheel mount, excluding the car itself.
3. Suspension force = spring x compression + damper x compression speed + anti-roll, never below zero.
4. Find forward and sideways speed at each contact, along the ground surface.
5. Calculate drive, brake and side forces.
6. Limit their combined size to grip x surface x wheel load.
7. Apply them at the raised contact point.
8. Apply drag and light high-speed yaw damping.
9. In the air, allow slight pitch and yaw control only.
10. Save the state and queue events.

**Traps**
- Slip angles are unstable below 1 m/s. Blend to a force that cancels the remaining speed.
- Side force must never reverse sideways motion within one tick.
- Rapier forces can persist between steps, depending on the method. Use impulses or reset forces each tick, and test it.
- Initialise Rapier before creating the world. Free the world and event queue on disposal.
- When the tab returns, reset the accumulator.

## Step 5: Camera and controls

**Camera:** 5.5 m behind, 2.1 m up; FOV 62 -> 78 degrees with speed; 0.12 s lag; 0.3 m sphere cast against walls; frame-rate-independent smoothing.

| Action | Keyboard | Gamepad |
|---|---|---|
| Steer | A/D or arrows | Left stick |
| Throttle / brake and reverse | W/S or arrows | Right / left trigger |
| Handbrake | Space | A |
| Nitro (input only) | Shift | X |
| Recover | R | Y |
| Camera | C | Right stick click |
| Debug panel | F1 | |

Holding brake at a stop for 0.25 s starts reversing. In Phase 0, recover puts the car upright at its last safe point.

**Debug panel:** a slider for every JSON value, reset, copy as JSON, and named presets in local storage. It shows FPS, tick time, speed, RPM, gear, and each wheel's load and slip.

## Step 6: Automated tests

Run these without a browser, using the real vehicle code and Rapier.

| Test | Pass condition |
|---|---|
| Rest | After 3 s settling: vertical speed under 0.01 m/s; under 2 cm drift in 10 s |
| Acceleration | 0-100 km/h in 10-12 s |
| Top speed | 125-135 km/h |
| Braking | 100-0 km/h in 35-42 m |
| Straight line | Under 0.5 m sideways in 200 m |
| Cornering | Full steer at 60 km/h on flat ground: no rollover |
| Handbrake | Rear slip angle exceeds front |
| Frame rate | 30, 60 and 144 FPS schedules reach identical state after the same tick count |
| Soak | 5 simulated minutes of seeded input; no invalid numbers or falling through |

Unit-test the suspension, tyre curve, gear changes, event queue and loop. One browser test loads the page, drives for 5 s, and checks movement with no console errors.

If a target fails, find the cause. **Do not loosen a test to make it pass** without the user's agreement and a `DECISIONS.md` entry.

## Order of work

1. Scaffold.
2. Loop, events, random numbers and tests.
3. Physics world, test track and simple rendering.
4. Suspension at rest, with tests.
5. Drivetrain, brakes and tyres, with tests.
6. Input and camera.
7. Debug panel and presets.
8. Tuning, measurement, user drive and documentation.

After each step, run `check` and `test` and update `PROGRESS.md`.

## Done when

- [ ] All tests, the type check and the production build pass.
- [ ] 60 FPS at 1080p on the GTX 1050 Ti; physics under 1 ms per tick.
- [ ] Results are logged in `PERFORMANCE_BUDGET.md`.
- [ ] The user has driven for 10 minutes, with feedback in the `VEHICLE_PHYSICS.md` tuning log.
- [ ] `PROGRESS.md` is updated.
- [ ] This file is replaced with the Phase 1 handoff.

**Then stop.** Do not begin Phase 1 without the user's approval.
