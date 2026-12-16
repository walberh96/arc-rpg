# Stoke: the concept

What the prototype ([prototype/stoke-fitness-rpg.html](prototype/stoke-fitness-rpg.html)) says
the app is, written as rules and numbers. Read from the prototype on 2026-12-16.

The prototype holds the idea, not the design: its screens are to be redesigned. Every number
here is a placeholder to tune. In the prototype each rule lives in a named table at the top of
its script (`TIERS`, `WORKOUTS`, `LIMITS`, `GEAR`, `NUDGES`, `RANKS`, `TESTS`).

## The idea

A fitness app that treats the person as the player character. The System issues the quest,
the person does it and confirms it, and the character's numbers go up. The character sheet is
honest: a stat is a measurement of what the body can do today, not a score.

## The loop

1. Each day the System issues four quests, one per trained stat: Strength, Core, Agility,
   Stamina.
2. The person does the workout. Reps are counted in sets, tapped on the phone or the watch.
   Distance and time are tracked by the watch.
3. The person confirms: "I did it". A rep quest can be confirmed outright; a tracked quest
   must reach its distance or time first, and still waits for the confirmation. Nothing is
   paid before it.
4. A confirmed quest pays XP toward the level and progress toward its stat.
5. Four confirmed quests clear the day: a bonus of twice a quest's XP, progress on Resolve,
   and one more day of streak.
6. At midnight the day closes and new quests are issued. A day that was not cleared ends the
   streak.

There is no skip button. A person who cannot do a workout says so, and the quest for that stat
is swapped for one they can do (see Workouts).

## Stats

Five: Strength, Core, Agility, Stamina, Resolve. Resolve is trained only by clearing the day.

| Stat | One point is | Test |
| --- | --- | --- |
| Strength | 10 reps in one go | the player's strength benchmark (push-ups) |
| Core | 10 reps in one go | the core benchmark (sit-ups) |
| Agility | 10 reps in one minute | the agility benchmark (squats) |
| Stamina | 1 minute without stopping | the stamina benchmark (run) |
| Resolve | 1 training day in the last week | up to 7 |

- **Start:** measured with the test, set by hand (1 to 20), or all 1s.
- **Growth:** a confirmed quest moves its stat `min(0.5, tier.statF × 0.5 / current value)`
  of a point: fast when the stat is low, slow when it is high.
- **Points to place freely:** 3 per level, 5 per rank, 5 at each streak mark (7, 14, 30, 60,
  100, 200, 365 days).
- **Measure again** any time: a re-test can raise a stat, never lower it. The sheet draws
  where the character started against where it is now.

## Levels

XP to clear level `n`: `500 + 100 × (n − 1)`.

## Daily quest size

Chosen by the person at creation.

| Tier | Reps | Rep step | Miles | Minutes | XP per quest | Stat factor |
| --- | --- | --- | --- | --- | --- | --- |
| Starter | 10 | 5 | 1 | 10 | 40 | 0.6 |
| Standard | 50 | 10 | 3 | 20 | 100 | 1 |
| Full | 100 | 10 | 6 | 40 | 160 | 1.5 |

A rep quest asks for `tier reps × the workout's scale`, rounded to 5, never under 5.

## Workouts

29 in the prototype, a stand-in for a real database. Each one has: the stat it trains, its
unit (reps, miles, minutes), what it needs from the body, the gear it uses, the muscles it
works, its scale, and its pool.

- **Pools:** 0 is the main pool, 1 is an adapted workout, 2 is the last resort that needs
  nothing. A player draws from the lowest pool they can do, so there is always a quest.
- **Rotation:** each stat draws from its pool by date, `(day number + stat index × 3) mod
  pool size`, so two days in a row differ when there is a choice.
- **Limits** (what a person can't do, for an injury or for good): running; jumping or high
  impact; getting down on the floor; squatting or kneeling; pushing with the arms; using
  hands or wrists; exercising on the feet.
- **Gear** (none is needed; owning it adds workouts to the rotation): dumbbells, barbell and
  bench, pull-up bar, resistance bands, kettlebell, jump rope.

| Stat | Main pool | With gear | Adapted | Last resort |
| --- | --- | --- | --- | --- |
| Strength | push-ups, pike push-ups, chair dips | pull-ups, dumbbell press, dumbbell curls, bench press, kettlebell swings, band rows | wall push-ups | seated leg lifts |
| Core | sit-ups, leg raises, bicycle crunches | hanging raises | knee raises | seated twists |
| Agility | squats, lunges, jump squats | jump rope | side steps, seated punches | toe taps |
| Stamina | run, stair climb | | brisk walk, arm cycling | seated march |

## Rest and decay

- **Full rest** pauses the quests and freezes the streak. It abandons an exam in progress.
- After 2 days in a row without a confirmed quest, every stat slips 0.1 of a point a day;
  after a week, 0.2 a day. A stat never falls under 1.

## Ranks and exams

Ranks are not handed out by level. Stats at or above a rank's bar unlock its exam; passing
the exam, every task confirmed in one day, is what ranks the character up.

| Rank | Title | Bar: Str / Core / Agi / Sta / Res | Exam: reps in one go, reps in a minute, minutes without stopping | Bench press |
| --- | --- | --- | --- | --- |
| E | Newcomer | the start | | |
| D | Regular | 3 / 3 / 3 / 10 / 3 | 30, 30, 10 | |
| C | Contender | 5 / 5 / 4 / 20 / 5 | 50, 40, 20 | |
| B | Veteran | 8 / 8 / 5 / 30 / 8 | 80, 50, 30 | 100 lb, or 0.6 × body weight |
| A | Vanguard | 12 / 12 / 6 / 45 / 12 | 120, 60, 45 | 150 lb, or 0.9 × |
| S | Apex | 18 / 18 / 7 / 60 / 18 | 180, 70, 60 | 225 lb, or 1.25 × |

- The tasks are built from the player's own benchmark workouts, so an exam respects their
  limits.
- The bench press is asked only of a player who owns a barbell and can press; it uses the
  body weight once one is logged.
- **Falling short:** the player records what they really managed. The exam fails, the sheet
  names the stat to work on, and the next attempt waits 3 days. An exam not finished by
  midnight fails too.
- **Passing** grants the rank, its title and 5 stat points.

## Between workouts

- **Nudges:** water after 2 hours (the goal is 8 glasses a day), food after 5, movement
  after 1.
- **Food log:** plain words, no calories.
- **Body:** height, and weight with its trend.

## Three devices, one state

- **Watch:** counts sets, tracks the run, shows the nudge, takes the confirmation.
- **Phone:** Today (level, XP, the four quests), Character (rank, stats, points to spend,
  measure again, injury or rest, inventory), Body (nudges, food, weight).
- **Web:** the full character sheet (radar of the five stats, the last 12 weeks, totals, the
  System log, the next unlocks) and body and food.

## The look the prototype proposes

Thermal colour is data: the interface warms from indigo to white-hot as today's quests fill.
Thermal is reserved for today's effort; long-term numbers (XP, stats) stay in ink. One dark
theme. Dela Gothic One for display, Instrument Sans for text.

## Ideas the prototype leaves open

- **A real workout database:** many more workouts, plus challenges, reviewed by a trainer or
  a physiotherapist, above all the adapted ones.
- **Weighted quests:** a quest like 10 reps with a 20 kg dumbbell pays Strength from load
  times reps, judged against the current Strength.
- **Exam standards** that scale with age and sex.
- **Exam results as measurements:** a failed task could pull the stat down to what was
  measured.
- **Make the numbers add up:** tune growth and slip so a month of quests moves a stat about
  as far as a re-test says it should. Where they disagree, the re-test is the truth.
- **Earned and bonus points:** store placed points apart from the measured number.
- **Keeping confirmation honest:** for tracked quests, the watch must have seen plausible
  effort (heart rate, pace, GPS distance) before the confirmation unlocks.
- **Rest that fits the injury:** slip only the stats an injury idles; a doctor's rest order
  softens the penalty.
- **Muscle coverage:** track which muscles each week's quests worked and steer the rotation
  toward whatever is behind.
- **Smarter reminders:** quiet hours, intervals the person sets, optional calories.
- **Real tracking:** distance and sets from the watch's sensors, progress synced across
  devices. Apple Watch first, Android after.
