# Needs human playtesting

Items only people can settle. Don't mark one done without real feedback, and don't infer it from automated or AI testing.

| # | Item | From | Status |
|---|---|---|---|
| 1 | At least 3 of 4 outside testers want another lap (`PLAYTEST.md`). **Phase 1 gate** | Phase 1 | Pending |
| 2 | A new player learns a 3 s drift within 5 minutes | Phase 1 | Pending |
| 3 | The user says driving is fun. **No map work before this** | Phase 1 | Pending (user said the phone controls "feel good") |
| 4 | Both touch layouts, both orientations and sound on a real phone | Phase 1 | Partly: arrows feel good on an iPhone |
| 5 | Gamepad with a real controller | Phase 0-1 | Pending |
| 6 | The user approves the look of each Blender asset and the `?street` slice | Phase 3 | **Approved by the user, 2026-12-30** |
| 7 | A Marathi reader checks every sign (`blender/textures/signs.png`) | Phase 3 | Pending |
| 8 | 15-minute iPhone run on `?street` and `?stress`; the earlier pass used the old car | Phase 3 | Pending |
| 9 | `?alive&bench=900` on the iPhone; report the copied results | Living street | Partly: 60 s run done 2026-12-31 (29.6 fps, 1% low 15.1); 15 minutes pending |
| 10 | Drive the junction: traffic feels fair, horn and near misses are funny, nothing blocks the camera | Living street | Pending |
| 11 | Listen to the horn and ambience | Living street | Pending |
| 12 | A Marathi reader checks the lines in `content/memes/street.json` and the new signs | Living street | Pending |
| 13 | Local Sutli: is 90 s fair, do the bonuses feel earned, are the checkpoints and arrow readable | Mission | Pending |
| 14 | Traffic: indicators readable, surprises always avoidable, no unfair block | Living traffic | Pending |
| 15 | Listen to the ten AI voice samples on PC and iPhone: Marathi pronunciation, the lower voice on the near miss, level against the engine; name the generating tool and check its terms before publishing; a fluent reader checks the new Marathi and Hinglish lines | Reactions | Pending |

## Technical checks already run (not human feedback)

| Date | Check | Result | Source |
|---|---|---|---|
| 2026-12-30 | Keyboard drift on the public build | 4.55 s and 4.55 s | ChatGPT's test, as reported by the user |
| 2026-12-30 | Simulated mobile drift on the public build | 3.90 s and 4.60 s | ChatGPT's test, as reported by the user |
