# Meme engine

The game notices what you did and roasts you at the right moment. **Timing and silence matter as much as the jokes.**

## Flow

Event -> build context -> filter -> score -> pick -> play -> remember.

It only listens. It never changes gameplay, except to request slow motion through the clock.

## Entry format (`content/memes/*.json`)

| Field | Required | Meaning |
|---|---|---|
| `id` | Yes | Unique and permanent |
| `trigger` | Yes | Event name or derived trigger |
| `lang` | Yes | `hinglish`, `mr` or `hi` |
| `text` | Yes | Subtitle |
| `translation` | Yes | Natural English meaning |
| `source` | Yes | Writer, voice and rights |
| `voice` | No | Audio asset ID |
| `conditions` | No | Rules below |
| `weight` | No | Default 1 |
| `priority` | No | 0-4, default from the trigger |
| `cooldownSec` | No | Default 90 |
| `intensity` | No | 1-3, default 1 |
| `reaction` | No | Overlay, slow motion or camera effect |
| `tags` | No | For variety and filtering |

```json
{
  "id": "crash.emi.01",
  "trigger": "vehicle.impact",
  "lang": "hinglish",
  "text": "Bhai EMI abhi baaki hai!",
  "translation": "Bro, the loan isn't even paid off yet!",
  "conditions": { "severity": { "min": 0.4 } },
  "intensity": 1,
  "tags": ["money", "crash"],
  "source": { "writer": "project", "voice": null, "rights": "original" }
}
```

## Conditions

All must match. Numbers take `min` and `max`; text takes a list.

Available: `severity`, `speedKmh`, `otherKind`, `damageStage`, `cash`, `missionId`, `mode`, `streak`, `racePosition`, `area`, `timeOfDay`.

Unknown names fail the content check.

## Derived triggers

| Trigger | Rule |
|---|---|
| `derived.slow` | Under 15 km/h for 12 s on a clear road, not during a mission stop |
| `derived.crashStreak` | 3 impacts in 20 s |
| `derived.cleanRun` | 90 s without contact at over 40 km/h average |
| `derived.hornSpam` | 5 honks in 6 s |
| `derived.wrongWay` | 4 s against one-way traffic |

## Selection

1. Drop entries that fail conditions, language, intensity or cooldown.
2. Drop any of the last 20 lines played.
3. `score = weight x specificity x freshness`
   - Specificity: 1 + 0.5 per matching condition.
   - Freshness: 0.2 just after its cooldown, back to 1 over 10 minutes. Halve it if the previous line shares a tag.
4. Pick at random by score with a seeded generator.
5. If nothing qualifies, stay silent.

## Timing

| Rule | Value |
|---|---|
| Gap between ambient lines | 12 s |
| Maximum per minute at Normal | 4 |
| Chance to speak: ambient / funny / large crash / win | 35% / 60% / 85% / 100% |
| Wait after an event | 150-300 ms |
| Protected start | First 1 s, except for story |

**Priority:** 4 story, 3 win or loss, 2 large crash, 1 funny event, 0 ambient. Lines waiting over 1.5 s are discarded.

## Settings

| Setting | Options |
|---|---|
| Intensity | Off, Halka (max 2/min), Normal (4), Full Lafda (7) |
| Language mix | Hinglish, Marathi and Hindi sliders |
| Subtitles | Off, small, medium, large; English translation on/off |
| Slow-motion reactions | On/off |

Off silences jokes, never mission instructions.

## Reactions

- **Overlay:** drawn stamps or stickers for up to 1.2 s, away from the centre of the road view.
- **Slow motion:** 0.35x for 0.8 s of real time, large crashes only, at most every 45 s, never in Time Trial.
- **Animated subtitle:** pop, shake or typewriter; plain in reduced-motion mode.

## Seed lines

| Trigger | Line | Translation |
|---|---|---|
| Crash | Bhai EMI abhi baaki hai! | Bro, the loan isn't paid off yet! |
| Rickshaw crash | Indicator ka recharge khatam ho gaya kya? | Did your indicator run out of recharge? |
| Wrong turn | Rasta chuklas bhava! | You missed the road, brother! |
| Nitro | Petrol tere papa bharne wale hain kya? | Is your dad paying for the petrol? |
| Slow | Arey bhava cycle gheun yeu ka? | Brother, shall I bring you a bicycle? |
| Win | Ek number bhava! | First class, brother! |
| Rickshaw crash, cash under ₹200 | Rickshaw thoka, wallet bhi thuk gaya. | You hit the rickshaw, and your wallet took the hit too. |

## Writing guide

- Under 10 words. The joke must work without the audio.
- React to the exact situation: money, speed, excuses, relatives, traffic.
- Write like a friend in the passenger seat.
- Hindi and Marathi are read aloud by a fluent speaker before approval.
- No abuse, slurs, real people, politics, religion or borrowed film dialogue.
- For every trigger, write at least 8 lines before release. Impacts need 25.

**MVP target:** about 150 lines, 60 voiced, roughly 60% Hinglish, 30% Marathi, 10% Hindi.

## Voice files

Mono, trimmed, matched loudness, under 4 s. Phase 7 chooses formats that play in every target browser. Every speaker gives written permission.

## Custom imports (after the MVP)

Player audio and short video stay on that device. The player confirms they have the rights. Files are size-limited, never uploaded, and left out of shared clips by default.

## Tests

- Every entry passes the schema, with unique IDs and valid conditions.
- 10,000 seeded events: no repeat within 20 lines, all limits respected.
- Every trigger has a matching line at each intensity and language setting, or is listed as intentionally silent.
- Average cost under 0.2 ms.
