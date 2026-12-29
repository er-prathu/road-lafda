# Vehicle physics

**Goal:** easy to drive, satisfying to slide, hard to break. Realism matters only where it improves feel.

## Model

One rigid body with four raycast wheels. We calculate suspension, tyre and drive forces; Rapier handles motion and collision. Wheels are visual only.

**Implementation notes (Phase 0)**
- Apply **continuous forces** (`addForceAtPoint`), reset each tick, not impulses. Impulses left a false velocity at rest and made the car creep on slopes.
- Read all four contact velocities **before** applying any force, or the car pulls to one side.
- Inertia (pitch, yaw, roll) is 900, 1000, 320 kg m^2, in `hatchback.json`.
- Camera values are in `content/camera.json`.

Straight-line values below were checked with a simple simulation (not Rapier): 0-60 in 4.4 s, 0-100 in 11.6 s, top speed 129 km/h, 37.5 m braking.

## Starter hatchback (`content/vehicles/hatchback.json`)

| Group | Parameter | Value |
|---|---|---|
| Body | Mass | 780 kg |
| | Wheelbase / track | 2.35 m / 1.30 m |
| | Centre of mass height | 0.45 m |
| | Collider (W x H x L) | 1.45 x 1.05 x 3.35 m, underside 0.20 m above ground |
| Wheel | Radius | 0.27 m |
| Suspension | Spring | 25,000 N/m per wheel (about 7.7 cm static compression) |
| | Damper | 2,650 N s/m per wheel (damping ratio about 0.6) |
| | Travel | 0.18 m |
| | Anti-roll | 8,000 N/m per axle |
| Drive | Layout | Front-wheel drive |
| | Peak force / power | 3,400 N / 42 kW |
| | Reverse | 1,800 N, 30 km/h limit |
| Gears | Overall ratios | 14.5, 8.9, 6.4, 5.2, 4.5 |
| | Up / down shift | 5,800 / 2,600 rpm; idle 850; limit 6,200 |
| | Shift cut | 150 ms, at least 400 ms between shifts |
| Brakes | Maximum | 1.0 g total, 60% front |
| Steering | Limit | 34 degrees at rest -> 7 degrees at 130 km/h |
| | Turn in / return | 0.12 s / 0.08 s |
| Tyres | Grip | 1.10 |
| | Peak slip angle | 8 degrees |
| | Sliding grip | 75% from 25 degrees |
| Air | Drag (0.5 x density x CdA) | 0.84 N per (m/s)^2 |
| | Rolling resistance | 0.012 x weight |

`CdA` is higher than a real car's. It sets the arcade top speed.

## Formulas

**Suspension**, per grounded wheel:
`load = max(0, spring * compression + damper * compressionSpeed + antiRoll * (compression - otherSideCompression))`

**Drive:** `force = throttle * min(peakForce, power / max(speed, 1))`, divided between driven wheels. It is zero during a shift cut. RPM comes from speed and gear ratio, smoothed for sound.

**Slip angle:** `atan2(sideSpeed, max(abs(forwardSpeed), 1))`

**Side grip curve:** rises smoothly from 0 to 1 at the peak angle, eases down to 0.75 at 25 degrees, then stays there.

**Combined limit:** `length(forward, side) <= grip * surface * load`. If exceeded, scale both down.

**One-tick limit:** side force may not exceed what stops the wheel's sideways speed in one tick, using the effective mass at the contact point.

**Low speed:** below 1 m/s, blend to a force that cancels remaining velocity. With no throttle this holds the car on slopes.

**Force height:** apply tyre forces at the contact point raised toward the centre of mass. Start at 60%; 0% gives full body roll and 100% gives none.

## Surfaces

| Surface | Grip multiplier | Extra |
|---|---|---|
| Dry asphalt | 1.00 | |
| Concrete | 0.95 | |
| Wet asphalt | 0.75 | Phase 10 |
| Wet painted line | 0.60 | Phase 10 |
| Dirt | 0.65 | 2x rolling resistance |
| Mud | 0.50 | 4x rolling resistance |

## Drift and assists

| Assist | Behaviour |
|---|---|
| Handbrake | Rear side grip falls to 45%, recovering over 0.35 s |
| Drift hold | Damped yaw torque toward a target angle set by steering (28 degrees at full lock, 0 when straight); fades from 40 to none at 50 |
| Counter-steer | Adds up to 30% of the needed angle; can be turned off |
| Straight-line stability | Light yaw damping above 80 km/h with little steering |
| Air control | Slight pitch and yaw only |

A drift starts above 12 degrees of body slip at over 25 km/h for 0.3 s, and ends below 8 degrees for 0.4 s.

## Nitro

+35% drive force and power for up to 2.5 s from a full tank. Near misses and drifts refill it. It also raises the camera FOV by 5 degrees.

## Damage

- Zones: front, rear, left, right. Stages: clean, dented, wrecked.
- Based on collision impulse divided by mass (speed change): ignore below 2 m/s, one stage at 5 m/s, two at 11 m/s.
- Ignore repeated hits on one zone for 0.5 s.
- Performance loss is at most 15% and never stops the car.

## Recovery

- Store a safe point every second when all four wheels are grounded, upright and on a road.
- Hold recover for 1 s to return there, stopped and facing along the road.
- Offer it automatically after 4 s of throttle with under 0.5 m/s movement, or after 2 s upside down.
- If traffic occupies the point, use the previous one.

## Camera

| Setting | Value |
|---|---|
| Offset | 5.5 m behind, 2.1 m up |
| Look point | 1.0 m up, plus up to 4 m ahead with speed |
| FOV | 62 -> 78 degrees with speed |
| Position lag | 0.12 s |
| Rotation | Blends from car direction to velocity direction while drifting |
| Collision | 0.3 m sphere cast; pull in within 0.05 s, ease out over 0.4 s |
| Shake | Impacts and rough roads only; adjustable to zero |

Use frame-rate-independent smoothing: `1 - exp(-dt / lag)`.

## Known traps

- Exclude the car's own collider from wheel rays.
- Use the ground normal to find forward and side directions on slopes.
- Chunk seams can create false bumps. Raycast wheels help, but watch the body collider.
- At 200 km/h the car moves 0.93 m per tick, so keep CCD on.
- Tune one parameter at a time and log it.

## Later vehicles

| Vehicle | Mass | 0-100 | Top speed | Character |
|---|---|---|---|---|
| Modified hatchback | 820 kg | 7.5 s | 170 km/h | Eager, slides easily |
| SUV | 1,700 kg | 10 s | 170 km/h | Heavy, handles bad roads |
| Sports car | 1,350 kg | 4.5 s | 250 km/h | Fast, punishes mistakes |
| Rickshaw | 380 kg | Never | 65 km/h | Tiny turning circle, tips easily |

Rickshaws need a three-wheel setup. Two-wheelers need a separate lean model and stay traffic-only until that is designed.

## Tuning log

| Date | Change | Why | Result |
|---|---|---|---|
| 2026-12-29 | Starting values | Simple straight-line check | Meets targets on paper |
| 2026-12-29 | Same values in Rapier | Phase 0 tests | 0-100 11.55 s, 129 km/h, 37.3 m braking; handbrake spins easily; awaiting user feedback |
| 2026-12-29 | None | User test drive | "Drive looks good"; Phase 0 approved |
| 2026-12-29 | Drift hold as a fixed push | First Phase 1 test | Spun to 88 degrees and stopped |
| 2026-12-29 | Target-angle controller: 28 degrees, stiffness 9000, damping 3500, limit 4000 N m; rear grip 0.95 while drifting | Sweep of 32 combinations; damping decided it | 3.3 s held, at most 36 degrees, ends near 30 km/h; not yet tried by a person |
| 2026-12-29 | Touch steering ramps to full lock in 0.22 s (0.44 s at speed), returns in 0.14 s | Arrows jumped to full lock | Not yet tried on a phone |
| 2026-12-29 | None | Feedback round 1: user drove the new controls on the iPhone | "Feel good" |
