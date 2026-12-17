# Arc RPG: the concept

The idea as rules and numbers. It was read from the prototype
([prototype/first-prototype.html](prototype/first-prototype.html)) on 2026-12-16 and
changed the same day by the review he marked. A rule that changed says what the prototype
had. Every number here is a placeholder to tune.

The prototype holds the idea, not the design. The design is in [design/](design/):
`arc-rpg.css` (the tokens and the base components), `design-system.html` and
`phone-mockup.html`, where every rule below can be tapped through.

## The idea

A fitness app that treats the person as the player character. The System issues the quest,
the person does it and confirms it, and the character's numbers go up. The character sheet is
honest: a stat is a measurement of what the body can do today, not a score.

The System has no voice and no personality. Everything it says is a pop-up with text: what
happened and what it changes.

## The loop

1. Each training day the System issues four quests, one per trained stat: Strength, Core,
   Agility, Stamina.
2. The person opens a quest and does the workout. Reps are counted in sets: one tap adds a
   set, and a rest timer follows. Time is counted by a timer, or taken from a workout Apple
   Health already holds.
3. The person confirms by holding a button. A rep quest can be confirmed outright; a timed
   quest must reach its time first. Nothing is paid before the confirmation.
4. A confirmed quest pays 100 XP and progress toward its stat.
5. Four confirmed quests clear the day: 200 XP more, progress on Resolve, and one more day of
   streak.
6. At midnight where the person is, the day closes and new quests are issued. A quest of a
   closed day can no longer be confirmed. A training day that was not cleared ends the
   streak, which shows when the next day is issued. A rest day does not.

There is no skip button. A person who cannot do a workout says so, for good (a limit) or for
today ("I can't do this today"), and the quest is swapped for one they can do.

## Stats

Five: Strength, Core, Agility, Stamina, Resolve. Resolve is trained only by clearing the day.

### One scale for every stat

A stat's number says how far along the rank bars that part of the body is. The bars are the
same for every stat, so 5 means "at the rank C bar" whichever stat it is.

| Number | Rank bar | Strength, Core: reps in one go | Agility: reps in a minute | Stamina: minutes without stopping |
| --- | --- | --- | --- | --- |
| 1 | the start | 10 | 10 | 3 |
| 3 | D | 30 | 30 | 10 |
| 5 | C | 50 | 40 | 20 |
| 8 | B | 80 | 50 | 30 |
| 12 | A | 120 | 60 | 45 |
| 18 | S | 180 | 70 | 60 |

Between two rows the number moves in a straight line, rounded down; a stat is never under 1.
The sheet shows the number and, under it, what the body measures ("Strength 6, 60 push-ups in
one go"). Resolve starts at the training days of the last week, from 1 to 7.

The prototype had one point as 10 reps in one go, 10 reps in a minute or 1 minute without
stopping, which asked Stamina 60 and Agility 7 for the same rank and flattened its radar.

- **Start:** the test is done in the app. Do the workout, tap when you stop, say how many;
  each result becomes its stat. Any test can be left for later, and a stat that is not
  measured is 1.
- **Growth:** a confirmed quest moves its stat `min(0.5, 0.5 / current value)` of a point:
  fast when the stat is low, slow when it is high.
- **Points to place freely:** 3 per level, 5 per rank, 5 at each streak mark (7, 14, 30, 60,
  100, 200, 365 days). Placed points are kept apart from the measured part: the sheet shows
  the sum, and the line under it always states what the body measures. The prototype added
  them into the stat.
- **Measure again** any time: a re-test can raise a stat, never lower it. The sheet draws
  where the character started against where it is now.

## Levels

XP to clear level `n`: `500 + 100 × (n − 1)`.

## The quest follows the stat

The prototype had three sizes chosen by hand (Starter, Standard, Full) that never moved.

- A rep quest asks for twice what its stat measures (in one go; for Agility, in a minute),
  times the workout's scale, rounded to 5 and never under 10. Strength 6 is 60 push-ups in
  one go, so 120 push-ups a day, or 60 pike push-ups (scale 0.5).
- A timed quest asks for the minutes Stamina measures, never under 10. Every Stamina quest is
  in minutes; distance is recorded, not asked. The prototype's runs were in miles.
- When a stat gains a point its quest grows from the next day, and the System says so.
- The three sizes remain only for a stat that is not measured yet: Starter (10 reps, 10
  minutes), Standard (50, 20) or Full (100, 40), picked when the test is skipped and held
  until the first test. Such a rep quest asks for the size's reps times the workout's scale,
  rounded to 5 and never under 5.

## Workouts

29 in the prototype, a stand-in for a real database. Each one has: the stat it trains, its
unit (reps or minutes), what it needs from the body, the gear it uses, whether it is done
outdoors, the muscles it works, its scale, its pool, and how it is done: three steps and the
most common mistake.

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

### "I can't do this today"

On any quest that is not confirmed. The person picks why, from the reasons that apply to that
workout: one of its needs ("my knee hurts"), "I can't go outside" for an outdoor workout, "I
don't have my gear with me" for one that uses gear. The System issues another workout for the
same stat that the reason does not rule out, from the lowest pool that has one. It counts for
today only: the person's lasting limits do not change, the swapped quest starts at zero, and
it is the one to do. The prototype only had lasting limits, set in a form.

## Rest and decay

- **Rest days:** the person picks one or two days of the week. On a rest day no quest is
  issued, the streak holds and stats do not slip.
- **Full rest**, for an injury or an illness, pauses the quests and freezes the streak. It
  abandons an exam in progress.
- **Decay** is for long absences: after 7 days in a row without a confirmed quest, rest days
  aside, every stat slips 0.1 of a point a day; after 14, 0.2 a day. A stat never falls
  under 1.

The prototype had no rest days: any day without a cleared quest ended the streak, and stats
began to slip on the third idle day, full rest included.

## Ranks and exams

Ranks are not handed out by level. Every stat at or above a rank's bar opens its exam;
passing the exam, every task confirmed in one day, is what ranks the character up. The bar and
the exam are the same measurement: the row of the scale above.

| Rank | Title | Bar, every stat | Bench press, with a barbell |
| --- | --- | --- | --- |
| E | Newcomer | the start | |
| D | Regular | 3 | |
| C | Contender | 5 | |
| B | Veteran | 8 | 100 lb (45 kg), or 0.6 × body weight |
| A | Vanguard | 12 | 150 lb (67.5 kg), or 0.9 × |
| S | Apex | 18 | 225 lb (102.5 kg), or 1.25 × |

- The tasks are built from the player's own benchmark workouts, so an exam respects their
  limits.
- The bench press is asked only of a player who owns a barbell and can press; it uses the
  body weight once one is logged. The target is shown in the person's units, rounded to what
  a bar can be loaded with: 5 lb or 2.5 kg.
- **Where it lives:** an open exam is a card of its own on Today. On exam day Today changes:
  the rank takes the place of the level and the tasks come first. The prototype reached the
  exam through a small chip beside the name.
- **Falling short:** the player records what they really managed. The exam fails, the card
  names the stat to work on and what was measured, and the next attempt waits 3 days. An exam
  not finished by midnight fails too.
- **Passing** grants the rank, its title and 5 stat points.

## The server pays

A device counts and confirms; it never grants. XP, levels, stat progress, the streak and ranks
are paid on the server, by the same rules the phone shows, so the phone, the watch and the web
always agree.

- The one thing a device may write is how far a quest has got, and only while the quest is not
  confirmed. The count is never more than the goal.
- A confirmation is paid once. A second one for the same quest is refused, even if both arrive
  at the same moment.
- A timed quest under its goal is refused. A rep quest is confirmed on the person's word.
- A person sees and confirms only their own quests.
- Everything issued and paid is written to the System log.

## Moments

What a confirmation pays is shown, and each moment is larger than the one before:

1. **A quest confirmed:** a System window with the XP moving into its bar and the stat moving
   toward its next point.
2. **The day cleared:** a sheet with the streak as its figure.
3. **A level:** the whole screen.
4. **A rank:** the whole screen, the largest moment in the app.

## Outside the app

- **What the System sends:** the daily quest when it is issued (7:00 AM), a reminder 3 hours
  before midnight when quests are still open, and a rank exam when it opens. Nothing else.
- **Quiet hours:** 10:00 PM to 7:00 AM unless the person changes them.
- **Lock Screen:** a ring with the day's heat and how many quests are confirmed, and a line
  with the next quest.

## The first release

- **The phone first**, with the whole loop. Then the web, then the Apple Watch.
- **The web is read-only at first:** the character sheet, the history, the System log, the
  next unlocks. Placing points, re-testing and editing limits or gear stay on the phone.
- **Body holds only the weight** and its trend, which the rank B exam uses. The water, food
  and movement nudges and the food log of the prototype come later.
- **Apple Health** gives weight, runs and walks, and exercise minutes when the person allows
  it; typing them is the fallback. A workout Health already holds is offered when a quest is
  opened, and the person still confirms. This needs a native app.
- **Units:** imperial or metric, picked when the character is created and changed later in
  settings. Values are stored in metric (kg, cm, km) and converted on display, so changing
  the units changes no data. The prototype was imperial only.

## The look

Chosen on 2026-12-17, from four groups of proposals: dark, with blue tones.

- **Thermal colour is data.** The interface is cold, dark blue. Today's effort heats it, from
  blue through violet to gold, and nothing else is warm; long-term numbers (level, XP, stats)
  stay in ink and in the interface's blue.
- **A game HUD of its own:** panels with two cut corners, uppercase labels, Chakra Petch for
  numbers and short titles, Instrument Sans for text. One dark theme.
- **The character is the stat sheet.** In the Character tab a figure in outline stands where
  a radar chart was: each part of the body is lit by its stat (head: Resolve; chest and arms:
  Strength; abdomen: Core; hips and legs: Agility; the heart: Stamina).
- **The mark** is an open arc in the ramp's colours: the same ring that shows the day.

The tokens, the components and their four rules (thermal is data, no state by colour alone,
48px targets, 13px floor) are in [design/arc-rpg.css](design/arc-rpg.css).

## Decided against (2026-12-16)

- Today opening with the next action in place of the level: the level stays its hero.
- A voice or personality guide for the System: it is a pop-up with text.
- A light theme.

## Ideas the prototype leaves open

- **A real workout database:** many more workouts, plus challenges, reviewed by a trainer or
  a physiotherapist, above all the adapted ones. The how-to of each workout is part of it;
  the mockup has sample text for three.
- **Weighted quests:** a quest like 10 reps with a 20 kg dumbbell pays Strength from load
  times reps, judged against the current Strength.
- **Exam standards** that scale with age and sex.
- **Exam results as measurements:** a failed task could pull the stat down to what was
  measured.
- **Make the numbers add up:** tune growth and slip so a month of quests moves a stat about
  as far as a re-test says it should. Where they disagree, the re-test is the truth.
- **Keeping confirmation honest:** for timed quests, plausible effort seen first (heart rate,
  pace, GPS distance) before the confirmation unlocks.
- **Rest that fits the injury:** slip only the stats an injury idles; a doctor's rest order
  softens the penalty.
- **Muscle coverage:** track which muscles each week's quests worked and steer the rotation
  toward whatever is behind.
- **Android**, after the Apple Watch.
