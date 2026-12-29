# Game design

## Vision

A visually serious arcade racer set in real Indian streets, with completely unserious humour. Players should recognise their neighbourhood, enjoy every corner, and send the result to a friend.

**Pillars, in order:** driving feel, recognisable place, humour that reacts to you, something worth sharing.

## Core loop

- **30 seconds:** weave through traffic, build Lafda, trigger a joke, spend the boost.
- **5 minutes:** finish a mission or race, earn cash, see the bill for your damage.
- **One session:** buy an upgrade, beat a ghost, send a challenge.

## Izzat and Lafda

| Meter | Earned by | Gives |
|---|---|---|
| **Izzat** (respect) | Clean driving, near misses, arriving on time | Story progress, better prices |
| **Lafda** (chaos) | Drifts, crashes, honking, shortcuts | Boost, silly cosmetics |

Neither is good or bad. Both play styles must progress. Reputation starts at zero.

## Modes

| Mode | Release |
|---|---|
| Free Roam, Time Trial, Quick Race, Career | MVP |
| Drift Challenge, Lafda Mode (score by chaos) | Phase 12 |
| Daily Challenges | Phase 14 |
| Endless Highway (procedural, labelled fictional) | Phase 15 |

## Career

The player starts with ₹500, an old family hatchback, a small Panvel garage and zero reputation.

| # | Mission | Hook | Main skill | Release |
|---|---|---|---|---|
| 1 | Interview at 10 AM | Arrive on time and with a presentable car | Speed with care | MVP |
| 2 | Petrol ₹100 Challenge | Reach the pump on fumes | Coasting, smooth throttle | MVP |
| 3 | Rickshaw Boss | A slow rival who knows every gap | Traffic weaving | MVP |
| 4 | Mummy Ka Phone | Errands change while you drive | Rerouting | Phase 12 |
| 5 | Biwi Calling | You said "5 minutes away"; make that lie true | Bold promises | Phase 12 |
| 6 | Shaadi Ka Season | Deliver the cake past bumps and baraats | Smoothness | Phase 12 |
| 7 | Mumbai Local | Race the train to the next station | Route knowledge | Phase 13 |
| 8 | Panvel to Mumbai | Season finale along a corridor | Everything | Phase 15 |

**Mission rules**
- 2-5 minutes long, with an instant restart.
- One clear objective on screen at a time.
- Failure is funny and still pays a little (10-20% of the reward).
- Story is told through phone calls and 2D portraits, not cutscenes.
- In "Biwi Calling" the player is the fool; the caller is sharp and right.

## "Bas 5 minute" bluff

Before selected missions the player picks a promised arrival time.

| Promise | Time | Reward |
|---|---|---|
| Honest | Normal | x1.0 |
| "Bas 10 minute" | -15% | x1.4 |
| "Bas 5 minute" | -30% | x2.0 |

Missing the promise costs Izzat, never cash already owned.

## Economy (starting values)

| Item | Amount |
|---|---|
| Starting cash | ₹500 |
| First mission | ₹1,200 before repairs |
| Typical mission or race | ₹800-2,500 |
| Repairs | ₹50-400, capped at 40% of the activity's reward |
| Engine, tyres, brakes, suspension, nitro: tiers 1/2/3 | ₹1,500 / ₹4,000 / ₹10,000 each |
| Cosmetics | ₹300-3,000 |
| Second vehicle (Phase 12) | About ₹25,000 |

- Cash never drops below ₹0, and a broken car can always drive.
- First upgrade after 2-3 paid activities, or 15-20 minutes.
- Replays pay 60% after the first completion; a new personal best pays full.
- No real-money purchases or advertising in the MVP.

## Power-ups

| Power-up | Effect | Release |
|---|---|---|
| Mirchi Boost | Nitro | MVP |
| Pressure Horn | Nearby traffic scatters; 12 s cooldown | MVP |
| Cutting Chai | 3 s slow motion | MVP |
| Nazar Battu | Absorbs one hit | Phase 12 |
| Nariyal Repair | Fixes one damage stage | Phase 12 |
| Rickshaw Mode | Tiny turning circle for 8 s | Phase 12 |

## Original mechanics

Scores are design judgement, 1-5. Lower is better for complexity and performance cost.

| # | Mechanic | Fun | Replay | Viral | Complexity | Perf | Release |
|---|---|---|---|---|---|---|---|
| 1 | **Log Kya Kahenge meter**: bystanders judge you; aunties give a final score | 5 | 5 | 5 | 2 | 1 | MVP, simple |
| 2 | **Challenge link**: route, time and taunt in a URL | 4 | 5 | 5 | 2 | 1 | MVP |
| 3 | **Horn language**: honk patterns change traffic reactions | 5 | 4 | 4 | 3 | 1 | Phase 12 |
| 4 | **"Bas 5 minute" bluff** | 5 | 5 | 4 | 2 | 1 | MVP |
| 5 | **Insurance claim**: pick the most absurd crash excuse | 5 | 4 | 5 | 2 | 1 | Phase 12 |
| 6 | **Jugaad repair**: rope, tape or bucket, each with silly handling | 5 | 4 | 4 | 3 | 1 | Phase 12 |
| 7 | **Parking boss fight**: an uncle directs you badly | 5 | 4 | 5 | 2 | 1 | MVP stretch |
| 8 | **Chai balance**: spill less, earn more | 4 | 5 | 4 | 2 | 1 | Phase 12 |
| 9 | **Shortcut uncle**: brilliant route or dead end | 4 | 4 | 4 | 3 | 1 | Phase 12 |
| 10 | **Baraat jam**: match the band's rhythm to pass | 5 | 3 | 5 | 4 | 3 | Later |
| 11 | **Pothole memory**: potholes persist; local knowledge is skill | 3 | 5 | 3 | 2 | 1 | Phase 12 |
| 12 | **Driver personality card** | 4 | 4 | 5 | 1 | 1 | MVP |
| 13 | **Seat-count chaos**: passengers add weight, wobble and commentary | 4 | 4 | 4 | 3 | 1 | Later |

## Challenge links

- Format: `#c=<compressed data>` with version, route, vehicle, target time, nickname and a preset taunt.
- The part after `#` is not sent to the server.
- Nickname is optional, 16 characters at most, and always escaped. Taunts are chosen from a list, not typed.
- Reject unknown versions, bad routes and impossible values with a friendly message.
- Times can be faked, so never present them as an official ranking.
- Full ghosts are shared as a file first. Short links need a backend and wait for Phase 14.

## Lafda Replay (Phase 11)

- Keep the last 30 s in memory.
- Score moments by impact, airtime, near misses and meme triggers.
- Re-render the best 8-15 s at 720 x 1280 with captions, then open the share sheet.
- If video encoding is unavailable, produce an image card.
- Imported audio is excluded from exports by default.

## Accessibility

- Subtitles on by default, three sizes, with an optional English translation.
- Remappable keys; steering assist; hold/toggle options.
- Camera shake, slow motion and flashes can be turned off.
- Never communicate by colour alone.

## Tone

**Do:** laugh at the player's driving, money, excuses and confidence. Celebrate local detail.

**Don't:** target religion, caste, region, gender, body, disability or accent. No real people. No hitting pedestrians; bystanders are roadside scenery and can't be harmed. No drink-driving jokes.

## MVP scope

**In:** 2 x 2 km Panvel; day and sunset; dry weather; station front, Panvel Flyover and 3-5 smaller spots; one upgradeable hatchback; five traffic types; Free Roam; 3 Time Trials; 2 Quick Races; 3 missions; about 150 lines, 60 voiced; garage; save; GPS; ghost; challenge link; personality card; keyboard, gamepad and touch.

**Out:** multiplayer, accounts, leaderboards, rain, night, video export, second district, extra player vehicles.

A new idea enters the MVP only if something of equal size leaves.
