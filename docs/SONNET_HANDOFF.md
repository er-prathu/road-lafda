# Handoff: Phase 1, driving feel and phone check (hard gate)

Phase 0 was approved by the user on 2026-12-29. Phase 1 makes driving fun before any content. **No map work until the user says it is fun.**

## Current state

All items below are **built and tested on the PC** (2026-12-29). Do not rebuild them. What remains is testing by people and tuning from their feedback; see `PROGRESS.md`.

## Build

| Item | File | Specification |
|---|---|---|
| Drift state and assists | `src/vehicle/drift.ts` | `VEHICLE_PHYSICS.md`, "Drift and assists" |
| Nitro | `src/vehicle/nitro.ts` | `VEHICLE_PHYSICS.md`, "Nitro". Near-miss refill waits for traffic |
| Damage | `src/vehicle/damage.ts` | `VEHICLE_PHYSICS.md`, "Damage" |
| Recovery | `src/vehicle/recovery.ts` | `VEHICLE_PHYSICS.md`, "Recovery" |
| Config checks | `src/vehicle/config.ts` | Reject missing or impossible values |
| Touch controls, two layouts | `src/ui/touch/` | Both produce `DriveInput` |
| Quality tiers | `src/render/quality.ts` | `PERFORMANCE_BUDGET.md` |
| Sound | `src/audio/engineSynth.ts` | Synthesised; starts on first key or tap |
| Placeholder car, skid marks, dust | `src/render/` | Procedural, no external assets |
| Blind preset comparison | `src/debug/panel.ts` | Load two presets as X and Y, reveal later |
| Mobile budget scene | `?stress` | For the 15-minute phone test |

## Fixed rules

As in `CLAUDE.md`: fixed 60 Hz, simulation free of three and audio, values in `content/`, no per-tick allocation, everything disposable. Do not loosen a test without the user's agreement and a `DECISIONS.md` entry.

## Done when

- [ ] Type check, tests and production build pass.
- [ ] A controlled 3 s drift is possible in a test and learnable by a person in 5 minutes.
- [ ] Keyboard, gamepad and touch tried; iPhone checked.
- [ ] The mobile budget scene holds 30 FPS on the iPhone for 15 minutes.
- [ ] At least 3 of 4 outside testers want another lap; the user says it is fun.
- [ ] `PROGRESS.md`, `PERFORMANCE_BUDGET.md` and the tuning log are updated; this file is rewritten for Phase 2.

Tuning is limited to three feedback rounds, then decide. **Then stop** for approval.
