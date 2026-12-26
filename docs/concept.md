# Rankborn: the concept

The idea as rules and numbers. It was read from the prototype
([prototype/first-prototype.html](prototype/first-prototype.html)) on 2026-12-16 and
changed the same day by the review he marked. A rule that changed says what the prototype
had. On 2026-12-25 the numbers of growth, slip and quest size were played out over a year and
set against what training studies measure; [Where the numbers come from](#where-the-numbers-come-from)
says what changed and why. They are still numbers to tune, now with a reason each.

The prototype holds the idea, not the design. The design is in [design/](design/):
`rankborn.css` (the tokens and the base components), `design-system.html`, and
`phone-mockup.html`, the pages the app was built from. Where a mockup and the app differ, the
app is right.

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
   streak. A point placed on a stat adds 2 XP to what that stat's quest pays; on Resolve, to
   the day's bonus.
6. At midnight where the person is, the day closes and new quests are issued. A quest of a
   closed day can no longer be confirmed. A training day that was not cleared ends the
   streak, which shows when the next day is issued. A rest day does not.

There is no skip button. A person who cannot do a workout says so, for good (a limit) or for
today ("I can't do this today"), and the quest is swapped for one they can do, or cut when it
is the amount that is too much.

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

Between two rows the number moves in a straight line, and past the last one it keeps going at
the same pace; a stat is never under 1. The sheet shows the number rounded down, the rest of it
as progress toward the next one, and under it what that is in the body: the test's own result
when that is all there is ("60 push-ups in one go, measured Dec 17"), or "about 62" once quests
have moved it since. Resolve starts at the training days of the last week, from 1 to 7.

A stat is measured with its benchmark: push-ups, sit-ups, squats, a run. A person whose limits
rule one out is measured with the first of these they can do, in the tests and in the exams. A
stand-in is easier or harder, so it has a worth, in parentheses: how many of it make one of the
benchmark. 90 seated punches in a minute are 30 squats, Agility 3; 15 chair push-ups, where the
arms lift almost the whole body, are 30 push-ups, Strength 3. The worths are estimates, and part
of what a trainer has to review.

| Stat | Benchmark, then what stands in for it |
| --- | --- |
| Strength | push-ups; incline push-ups (1.5), chair push-ups (0.5), seated leg lifts (2), shoulder blade squeezes (1) |
| Core | sit-ups; standing knee raises (3), seated twists (3), belly braces (0.5) |
| Agility | squats; side steps (2), seated punches (3), toe taps (3), arm circles (3) |
| Stamina | run; stair climb (1), brisk walk (3), arm cycling (2), seated march (3), chair dancing (3) |

The prototype had one point as 10 reps in one go, 10 reps in a minute or 1 minute without
stopping, which asked Stamina 60 and Agility 7 for the same rank and flattened its radar.

- **Start:** the test is done in the app. Do the workout, tap when you stop, say how many;
  each result becomes its stat. Any test can be left for later, and a stat that is not
  measured is 1.
- **Growth:** 25 confirmed quests are worth one point of Strength, Core or Agility, and 12 one
  of Stamina: 0.04 and 0.08 of a point each. It is slow on purpose. Between two tests a stat
  is an estimate, and an estimate that runs ahead of the body asks too much of it the next
  day; the way to go up faster is to measure again. Resolve, which is not a measurement,
  moves `min(0.5, 0.5 / current value)` of a point with each cleared day.
- **Points to place freely:** 3 per level, 5 per rank, 5 at each streak mark (7, 14, 30, 60,
  100, 200, 365 days). Placed points are kept apart from the measured part: the number
  is what the body measures, and the points show beside it ("4 +9"). They do not open an exam.
  What they do is pay: each one adds 2 XP to its stat's quest, every day from then on. The
  prototype added them into the stat, and until 2026-12-25 the sheet showed the sum; after forty
  days that read Agility 23 on a body that measures 4.
- **Measure again** any time: a re-test can raise a stat, never lower it. The sheet draws
  where the character started against where it is now. An exam task counts as a re-test only
  when it goes over what the stat already measures: people stop at the bar, and stopping there
  says nothing about the most they can do. Nor does it once a limit changed during the exam has
  given the stat another benchmark.
- **The quest follows the body.** When a re-test comes out lower, the number stays
  and the quests are sized from what was measured, growing from there until a test catches up.
- **A number belongs to the workout that measured it.** When a limit is added or lifted and the
  stat gets another benchmark, the number stays but the stat counts as not measured: its quest
  goes back to the starting size, workouts included, until the new benchmark is done. Someone
  who was tested with seated punches is not sent jumping jacks the day the cast comes off.

## Levels

XP to clear level `n`: `500 + 100 × (n − 1)`.

## The quest follows the stat

The prototype had three sizes chosen by hand (Starter, Standard, Full) that never moved.

- A rep quest asks for twice what its stat measures (in one go; for Agility, in a minute),
  times the workout's scale, rounded to 5 and never under 10. Strength 6 is 60 push-ups in
  one go, so 120 push-ups a day, or 60 pike push-ups (scale 0.5).
- A timed quest asks for the minutes Stamina measures, times the workout's scale (a walk is
  twice as long as a run), never under 10. Every Stamina quest is in minutes; distance is
  recorded, not asked. The prototype's runs were in miles. A hold (plank, wall sit) is timed
  too: its scale turns the reps into minutes, by the half minute and never under one.
- **It moves with the progress**, not only with the whole point: the goal goes up 5 reps at a
  time instead of doubling the day a stat goes from 1 to 2.
- **It has a ceiling:** 200 reps before the workout's scale, 120 for Core, which bends the lower
  back; and 45 minutes, or 60 for the gentler workouts. Past it a day gets harder with the
  workouts that unlock, not longer.
- **It eases in.** The first training days ask for 60, 70, 80 and 90% of the quest, and the
  fifth for all of it. The same ramp follows any break of 7 training days or more.
- The three sizes remain only for a stat that is not measured yet: Starter (10 reps, 10
  minutes), Standard (50, 20) or Full (100, 40), picked when the test is skipped and held
  until the first test. Such a rep quest asks for the size's reps times the workout's scale,
  rounded to 5 and never under 5.

## Workouts

A table of 102, in `packages/rules/src/workouts.ts`, still to be reviewed by a trainer or a
physiotherapist. Each one has: the stat it trains, its unit (reps or minutes), what it needs
from the body, the gear it uses, whether it is done outdoors, what it works, its scale, its
pool, the stat numbers it belongs to, and how it is done: three steps, the most common mistake
and a figure that moves.

- **Pools:** 0 is the main pool, 1 is an adapted workout, 2 is done in a chair. A player draws
  from the lowest pool they can do, and from the next ones too while there are fewer than three
  workouts to alternate, so limits do not mean the same movement every day. Each stat has one
  that needs nothing, so there is always a quest.
- **Unlocks:** a harder workout joins the main pool when its stat reaches a number (pike
  push-ups at Strength 4, archer push-ups at 10), and an easier one leaves it (knee push-ups
  after 2) unless fewer than three are left. A person who cannot do one push-up yet is never
  sent ten of them; a bar over the chest, a deadlift or a kettlebell swing waits until
  Strength 3, and a jump until Agility 2. The next workout to unlock is part of what the
  character sheet shows.
- **Rotation:** each stat draws from its pool by training day, `(training day + stat index × 3)
  mod pool size`, so two days in a row differ when there is a choice, and a rest day skips no
  workout. The table's order alternates what is worked, and two jumping workouts never sit side
  by side in a pool, whatever the limits and the gear: a gentler one goes between them, from the
  next pools if it has to. The usual advice is to leave 48 hours or more between jumps. Only the
  day a workout joins or leaves the pool can break it, about once a year.
- **Limits** (what a person can't do, for an injury or for good): running; jumping or high
  impact; getting down on the floor; squatting or kneeling; bending or loading the back; pushing
  with the arms or holding the body up with them; using hands or wrists; exercising on the feet;
  moving the legs, which rules out running, jumping, the floor, the knees and standing too.
- **Gear** (none is needed; owning it adds workouts to the rotation): dumbbells, barbell and
  bench, pull-up bar, resistance bands, kettlebell, jump rope, bicycle.
- **How heavy:** a quest with dumbbells, a kettlebell or a bar says it as reps, since nobody has
  the same ones: a weight the person could lift about two and a half sets of without stopping, and
  15 times at least. A set is a fifth of the quest, so 50 rows go in sets of 10 with a weight
  they could row 25 times.

### "I can't do this today"

On any quest that is not confirmed. The person picks why, from the reasons that apply to that
workout: one of its needs ("my knees hurt"), "I can't go outside" for an outdoor workout, "I
don't have my gear with me" for one that uses gear. The System issues another workout for the
same stat that the reason does not rule out. Knees or a back that hurt are a reason on a jump or a
run too, and rule those out with the rest. Swapped again the same day, a quest keeps every reason
already given: hands that hurt after the knees did bring back no squats. It counts for today only:
the person's lasting limits do not change, the swapped quest starts at zero, and it is the one to
do. The prototype only had lasting limits, set in a form.

**"It's too much for me today"** is the other answer, always there: the System cuts the quest
to two thirds. It pays its XP and counts for the day, and it does not move its stat, so the
next quests wait for the body to catch up. A quest is cut once.

## Rest and time away

- **Rest days:** the person picks one or two days of the week. On a rest day no quest is
  issued, the streak holds and stats do not slip. A change counts from the day after it: today
  stays as it began, and each day behind is judged by the rest days it had.
- **Full rest**, for an injury or an illness, pauses the quests and freezes the streak until
  the person ends it. It ends an exam in progress, which then waits like a failed one. Stats
  still slip after 7 days, because the body does.
- **Slip** is for long absences: after 7 days in a row without a confirmed quest, rest days
  aside, every stat loses 1/150 of itself a day, about a tenth in a month away and a quarter
  in two. Where the last test came out lower than the number, both fall by the same share. A stat
  never falls under 1.

The prototype had no rest days: any day without a cleared quest ended the streak, and stats
began to slip on the third idle day, full rest included.

## Where the numbers come from

Played out over a year, six days a week, the first numbers failed the app's own idea. A person
who managed 10 push-ups was sent 20 on the first day, 60 a week later and 100 after a month,
under a sheet that said "30 push-ups in one go" on day seven without anyone having counted
them. A month away took 45% of a stat. What changed on 2026-12-25, and what it leans on:

- **Growth.** In eight-week programs of push-ups people gain from a quarter more reps
  (14 to 18 on average, [students training with body weight](https://studia.reviste.ubbcluj.ro/index.php/subbeducatio/article/download/10209/9876/34017))
  to nearly twice as many after 24 hard sessions
  ([suspended push-ups to failure](https://pubmed.ncbi.nlm.nih.gov/31466083/)). A point a month
  sits at the high end of that. Running without stopping comes faster:
  [Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/) goes
  from a minute to half an hour in nine weeks, so Stamina moves at twice the pace.
- **No jumps.** Among 5,205 runners, a session more than a tenth longer than the longest of
  the last 30 days went with more injuries, and the weekly total did not
  ([British Journal of Sports Medicine, 2025](https://pubmed.ncbi.nlm.nih.gov/40623829/)). Hence
  the goal that follows the progress, the ease-in and its return after a break.
- **Time away.** Trained people lose 4 to 14% of their aerobic capacity in up to four weeks
  off and 6 to 20% beyond that
  ([review, 2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9398774/)).
- **The ceiling** is a judgement, not a study: at rank S the first rules asked for 360
  push-ups and an hour of running, every day.

Played again, the same person is sent 10 push-ups on the first day, 25 after a week, 40 after a
month and 100 after four, and opens the rank D exam in about two months, or sooner by
measuring again.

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

- Only the measured part of a stat opens an exam; placed points do not.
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
- Everything issued and paid is written to the System log, which the person can read.
- "Today" is the date where the phone is: it sends its time zone when it asks for the day, and
  how far that is from UTC, for a zone too new for the server to know.
- **Without signal** the phone keeps the day and the count, and a confirmation waits on the
  phone until the server answers. It still has to arrive before the day closes.
- The person can delete the character and the account, with everything in them, from the app.

## Moments

What a confirmation pays is shown, and each moment is larger than the one before:

1. **A quest confirmed:** a System window with the XP moving into its bar and the stat moving
   toward its next point.
2. **The day cleared:** a sheet with the streak as its figure.
3. **A level:** the whole screen.
4. **A rank:** the whole screen, the largest moment in the app.

What happened while the person was away is told too, in System windows on Today, once: a streak
that ended, stats that slipped, an exam that opened.

## Outside the app

- **What the System sends:** the daily quest in the morning (7:00 AM unless the person picks
  another hour), with a rank exam when one is open, and a reminder 3 hours before midnight
  when quests are still open. Nothing on a rest day. The phone writes them itself from the rules,
  a week ahead, so they need no push server. The hours are those of where the phone is.
- **While a quest is being done**, the end of its timer, or of the rest between two sets, rings on
  a phone that is locked. Nothing else is ever sent.
- **Quiet hours:** 10:00 PM to 7:00 AM. Neither of the day's messages falls in them.
- **Lock Screen and Home Screen:** a ring with the day's heat and how many quests are confirmed,
  and a line with the next quest. A quest being timed, or the rest between two sets, runs on
  the Lock Screen and in the Dynamic Island. After a week without opening the app they stop
  showing days nobody issued, and ask to open it.
- **On Android** the Home Screen widget shows the day and its four quests, and turns to the next
  day within the hour. Nothing runs on the Lock Screen there: the message at the end of a timer
  or a rest does that work. Android holds messages back to save battery, so the person can let
  Rankborn's ring on time.

## On the wrist

The watch counts and confirms what the phone was issued. It holds no rule of the game: the phone
sends it the days as words and numbers. There are two apps, and they do the same: one for the Apple
Watch, beside an iPhone, and one for Wear OS, beside an Android phone: a Galaxy Watch from the 4
on, a Pixel Watch, or any other with Wear OS 3 or later.

- **Counting:** a tap adds a set, or two fingers tapped together on the watches that know the
  gesture; the crown or the bezel makes the set larger or smaller, and the rest between two sets
  counts down. A timed quest goes on with the wrist down, and the wrist is tapped when the time is
  in. What one device counts shows on the other as it is counted, and the last count stands.
- **Confirming:** the watch asks the server itself, with a pass the phone gave it, which lasts an
  hour. When the pass has ended it asks through the phone, which does not have to be open. Without
  signal the confirmation waits, and goes by itself when there is some, with the app closed too.
  After the pass has ended it goes when either app is opened. It has to arrive before midnight.
- **The watch face** shows the ring with the quests confirmed, and the next quest.
- **On Wear OS** the day also has a tile, one swipe from the watch face, which opens the next quest;
  and a timer that is running leaves its mark on the face, to go back to it. The ground is black, as
  those watches ask, and a quest's heat fills the arc around the glass.
- Creating a character, placing points, swaps, tests and exams stay on the phone, which is where
  the day is issued too.

## The first release

- **The phone first**, with the whole loop. Then the web, then the Apple Watch, then Android and
  its watches.
- **Android has the whole loop of the phone**, and a watch. It has no Apple Health.
- **The web is read-only at first:** one page, opened with the email that keeps the character:
  the sheet, today's quest as the phone counts it, the days trained, the next unlocks, the
  weight, everything done and the System log. It never issues a day, because only the phone
  says where the person is. Placing points, re-testing and editing limits or gear stay on the
  phone.
- **Body holds only the weight** and its trend, which the rank B exam uses. The water, food
  and movement nudges and the food log of the prototype come later.
- **Apple Health** gives the weight and the day's workouts when the person connects it; typing
  the one and counting the other are the fallback. A run, a walk or a ride that Health already
  holds is offered when that day's Stamina quest is the same activity, and the person still
  confirms. Two apps that kept the same run count it once. It is read and never written: the
  weight goes to the server, and the workouts never leave the phone. This needs a native app.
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
- **The name is one scene, not a typed word** (2026-12-26): the R is a hooded hunter, the A a mountain,
  the N a staircase of six ranks, the B two System windows, the O a gate with someone coming out.
  One strike cuts RANK from BORN, and one sword is both the K's stem and the last N's. **The logo**
  is the first R close up, the light of its eye cutting through the hood. `design/brand.mjs` draws
  them. The ring that shows the day stays an open arc.

The tokens, the components and their four rules (thermal is data, no state by colour alone,
48px targets, 13px floor) are in [design/rankborn.css](design/rankborn.css).

## Decided against (2026-12-16)

- Today opening with the next action in place of the level: the level stays its hero.
- A voice or personality guide for the System: it is a pop-up with text.
- A light theme.

## Ideas left open

- **A trainer's review of the workouts**, above all the adapted ones, their scales and the
  numbers they unlock at.
- **Challenges** beside the daily quest.
- **Weighted quests:** a quest like 10 reps with a 20 kg dumbbell pays Strength from load
  times reps, judged against the current Strength.
- **Exam standards** that scale with age and sex.
- **Exam results as measurements, downward too:** a failed task could pull the stat to what
  was measured. Today it only goes up.
- **Keeping confirmation honest:** for timed quests, plausible effort seen first (heart rate,
  pace, GPS distance) before the confirmation unlocks.
- **Rest that fits the injury:** slip only the stats an injury idles; a doctor's rest order
  softens the penalty.
- **Muscle coverage:** track which muscles each week's quests worked and steer the rotation
  toward whatever is behind. Today the order of the table does it.
- **Health Connect**, so Android has the weight and the workouts too.
