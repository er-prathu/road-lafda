# Performance budget

**These are targets, not measurements.** Add real results to the log below.

## Quality tiers

| Budget | High (GTX 1050 Ti, 1080p) | Medium | Mobile (iPhone 16 Pro) | Low |
|---|---|---|---|---|
| FPS | 60 | 60 | 30 | 30 |
| Draw calls, with shadows | 900 | 600 | 300 | 180 |
| Visible triangles | 1.5M | 900k | 450k | 250k |
| Texture GPU memory | 500 MB | 350 MB | 180 MB | 110 MB |
| Total GPU memory | 900 MB | 600 MB | 300 MB | 200 MB |
| JavaScript heap | 350 MB | 300 MB | 200 MB | 150 MB |
| Active traffic | 35 | 25 | 16 | 10 |
| Traffic with collision | 14 | 10 | 8 | 5 |
| Physics per tick | 2.5 ms | 3 ms | 4 ms | 5 ms |
| Shadows | 2 cascades, 2K | 1, 2K | 1, 1K | Blob |
| Full-detail chunk ring | 1 | 1 | 1, nearest 4 only | Current chunk |
| Low-detail rings | 3 | 2 | 2 | 1 |
| Render scale | 1.0 | 0.85 | 1.25-1.5 x CSS pixels | 0.6-0.75 of native |

At 30 FPS, each frame runs two physics ticks.

## Frame plan

| Work | 60 FPS (16.6 ms) | Mobile 30 FPS (33.3 ms) |
|---|---|---|
| Simulation | 4 | 10 |
| Rendering on the CPU | 5 | 9 |
| Streaming | 2 | 3 |
| UI and audio | 1 | 2 |
| Spare | 4.6 | 9.3 |

GPU time: under 13 ms on High, under 26 ms on Mobile.

## Loading

| Item | Target |
|---|---|
| First playable download, compressed | 15 MB desktop, 12 MB mobile |
| Whole MVP | 80 MB or less |
| Chunk | 600 KB average, 1.5 MB maximum |
| Any hosted file | Well below 25 MiB |
| Time to drive | 8 s at 20 Mbps; 3 s when cached |
| Worst streaming frame | 50 ms |

## Techniques, in order

1. Instance repeated props; merge static meshes per chunk and material.
2. Share texture atlases and materials.
3. Hide distance with fog and the skyline.
4. LODs and distance culling.
5. Pool objects; allocate nothing per frame.
6. Decode assets in workers; upload a little per frame.
7. Prepare shaders during loading.
8. Bake lighting for static objects where practical.

## Automatic quality

- Choose a starting tier from a short benchmark, not the device name.
- If the average misses target for 3 s, lower render scale in 10% steps to 60%.
- If still slow, reduce shadows, effects, then traffic visuals.
- Recover slowly, and never change physics or race rules.
- The player can lock a tier.

## Looks for less

| Look | Method |
|---|---|
| Sunset | Prebuilt sky, warm sun, fog colour, one tone-mapping setting |
| Wet road (Phase 10) | Darker, smoother material; environment reflection; fake light streaks |
| Rain (Phase 10) | Particles around the camera |
| Contact shadow | Baked blob under vehicles |
| Overhead wires | Simple curves merged per chunk |
| Bystanders | Low-detail instances with shader sway |

No ray tracing or real-time global illumination. No screen-space reflections on mobile.

## Honest limits

- iOS can reload memory-heavy tabs. Memory matters more than triangles there.
- An iPhone 16 Pro is a flagship. Test a budget Android before release.
- Phones slow down as they heat up. Test for 15 minutes.
- The PC's desktop used about 1.1 of 4 GB GPU memory during planning.
- Browser GPU memory can't be read exactly; estimate it from loaded assets.

## How to measure

1. Production build, other heavy apps closed, 1080p, cache cleared for loading tests.
2. Drive the same recorded route for 3 minutes.
3. Record average FPS, 1% low, worst frame, draw calls, triangles, heap and physics time.
4. Phase 4 onward: repeat on the phone for 15 minutes.

A phase fails if it misses the target by more than 10%, or gets 10% worse without an explanation in `DECISIONS.md`.

## Measurement log

| Date | Phase | Device | Tier | Avg FPS | 1% low | Draw calls | Triangles | Physics | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-29 | 0 | i5-8400, GTX 1050 Ti, 1080p, Edge headless | No tiers yet | 60 | 59.5 | 46 | 1,668 | 0.13 ms | 60 s scripted drive; worst frame 16.9 ms; 1.8 MB gzipped JS |
| 2026-12-29 | 1 | Same PC, 1080p, Edge headless | High | 60 | 59.4 | 67 | 4,556 | 0.10 ms | 60 s drive; 1.8 MB gzipped JS |
| 2026-12-29 | 1 | Same PC, 844x390 touch emulation, `?stress` | Mobile | 29.7 | n/a | 300 | 455,884 | 0.10 ms | 25 s only; not a phone measurement |
| 2026-12-29 | 1 | iPhone 16 Pro, `?stress`, portrait, dev server | Mobile | 29.1 | lowest 27 | 283 | 455,068 | 1.35 ms | Early reading after 0.2 min only; worst frame 45 ms; 15-minute run still needed |
| 2026-12-29 | 1 | iPhone 16 Pro, `?stress`, portrait, dev server, 15.1 min | Mobile | 29.8 | lowest 22 (half-second window, not a 1% low) | 279 | 454,780 | 2.65 ms | Pass: within 10% of 30; worst frame 46 ms |
| 2026-12-30 | 3 | Same PC, 1080p, Edge headless | High | 60 | 59.5 | 51 | 7,608 | 0.11 ms | 60 s drive with the Blender hatchback; worst 16.9 ms |
| 2026-12-30 | 3 | Same PC, 1080p, Edge headless, `?street` with upgraded assets | High | 60 | 59.4 | 74 | 393,304 | 0.16 ms | Before upgrade on the same street: 51 draw calls, 21,242 triangles. Textures about 77 MB. No phone run |
| 2026-12-30 | 3 | Same PC, `?street`, sampled each second (corrects the row above, read at the end of the drive) | High and Mobile emulation | 57; mobile 28-29 of 30 | n/a | up to 219 | up to 1,148,292 | 0.15 ms | **Over the mobile budget.** 969k at spawn |
| 2026-12-30 | 4 | Same PC, Edge headless, `?street` after optimisation, 30 views | High / Mobile (simulated) | 56.6 / 28.3 (frame-paced) | 55.2 / 27.8 | 180 / 175 | 328,300 / 299,094 | n/a | Was 219 and 1.16M. Textures about 53 / 41 MB |
| 2026-12-30 | 4 | Same PC, Edge headless, `?alive`, 40 views | High / Mobile (simulated) | 56.7 / 28.3 (frame-paced) | 55.2 / 27.7 | 271 / 240 | 481,802 / 421,502 | n/a | No real phone run |
| 2026-12-31 | 4 | **Real** iPhone (iOS 18.7, Safari), `?alive&bench`, 60 s, portrait, public build `7624ea4` | Mobile | 29.6 | 15.1 | 206 (mean 137) | 414,024 (mean 296,077) | n/a | From the user's screenshot. Worst frame 250 ms (the bench's ceiling), cause not known. 14 s in: 29.2 fps, 1% low 17.2, worst 66 ms. Textures about 41 MB |
| 2026-12-31 | 4 | Same iPhone, `?alive&bench`, 60 s, portrait, local Wi-Fi build with slow-frame trace | Mobile | 29.1 | 21.7 | 206 (mean 138) | 414,024 (mean 296,098) | n/a | From the user's screenshot. Worst frame 47 ms; no frame over 50 ms |
