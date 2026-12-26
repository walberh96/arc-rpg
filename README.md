<p align="center">
  <img src="docs/screenshots/banner.webp" alt="Rankborn: a fitness app that plays like a role-playing game. Three of its screens: today's quests, a finished count and the character sheet." width="100%">
</p>

# Rankborn

A fitness app that plays like a role-playing game. You are the player character: the System
issues four quests a day, you do them and confirm them, and your numbers go up. Your stats are
measurements of what your body can do today, your level comes from XP, and each rank from E
to S is earned by passing an exam.

It runs on the iPhone and on Android, on the Apple Watch and on the Galaxy Watch (or any other with
Wear OS), with widgets and a web page, over a server of its own.

> **In development.** All of it works on simulators against a local server. Nothing is published
> yet, and no trainer or physiotherapist has reviewed its workouts. What is left is in
> [docs/going-live.md](docs/going-live.md).

## How it plays

| | | | |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/today.webp" width="156" alt="Today: level 17, a rank exam that is open, the XP bar, the five stats and four quests, the first one done"> | <img src="docs/screenshots/how.webp" width="156" alt="How to do pike push-ups: a moving figure, three steps and the most common mistake"> | <img src="docs/screenshots/quest.webp" width="156" alt="A quest in progress: 24 of 40 pike push-ups, with the rest between two sets counting down"> | <img src="docs/screenshots/ready.webp" width="156" alt="The count is in: the screen turns hot and a button says hold to confirm"> |
| **Today.** Four quests, one per stat, sized from what you measure. | **How.** Every workout has its steps, its mistake and a figure that moves. | **A quest.** Tap anywhere to add a set. The screen warms as you go. | **The count is in.** Hold to confirm. Nothing is paid before that. |
| <img src="docs/screenshots/reward.webp" width="156" alt="A System window: pike push-ups confirmed, XP and Strength moving up"> | <img src="docs/screenshots/character.webp" width="156" alt="The character sheet: a figure in outline, each part of the body lit by its stat"> | <img src="docs/screenshots/exam.webp" width="156" alt="Exam day for rank D: four tasks, three of them done"> | <img src="docs/screenshots/rank.webp" width="156" alt="Rank D: the letter inside an open arc, on a hot screen, with 5 stat points to place"> |
| **The System answers.** A pop-up with what the quest paid. | **Your character.** The body is the stat sheet: each part is lit by its stat. | **A rank exam.** Every task in one day. Fall short and you record what you managed. | **The rank.** The largest moment in the app. |

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/figures-still.svg">
  <img src="docs/screenshots/figures.svg" alt="Eight of the moving figures: run, pull-ups, kettlebell swings, jumping jacks, mountain climbers, bike ride, deadlifts and seated boxing" width="100%">
</picture>

102 workouts, each with its figure, drawn from a few poses by the code in
[`figure.ts`](packages/rules/src/figure.ts). Say what you can't do, for good or just today, and
the quests go around it: there is always one that needs nothing, and a chair is enough for
every stat.

## Outside the app

| | | | |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/lock.webp" width="156" alt="The Lock Screen: the timer of a quest running, and the day as a ring"> | <img src="docs/screenshots/widget.webp" width="156" alt="The Home Screen: a widget with the day's ring and its four quests"> | <img src="docs/screenshots/watch.webp" width="132" alt="The Apple Watch app counting a set"><br><br><img src="docs/screenshots/wear.webp" width="132" alt="The same on a round Wear OS watch: 60 of 95 calf raises, with the heat in the arc around the glass"> | <img src="docs/screenshots/android.webp" width="156" alt="Android: Today at rank D, with the first of four quests done"> |
| **The Lock Screen.** A timer or a rest runs there and in the Dynamic Island. | **The Home Screen.** The day warms up as you go. | **The watch**, Apple's or Galaxy. It counts and confirms by itself. The crown or the bezel sizes a set. | **Android.** The whole loop of the phone, with its own widget. |

<img src="docs/screenshots/web.webp" width="100%" alt="The web page: the character sheet, today's quests, the days trained and the next unlocks on a wide screen">

**The web page** is the same character on a wide screen. It follows the phone as it counts.

## The ideas behind it

- **A stat is a measurement, not a score.** Strength 6 means 60 push-ups in one go. Every stat
  uses the same scale, the rank bars, so a 5 is "at rank C" whichever stat it is.
- **The quest follows the body.** It grows a little with every quest you confirm, starts easy,
  and starts easy again after a week away. The numbers were set against training studies, and
  [the concept](docs/concept.md#where-the-numbers-come-from) says which.
- **No skip.** If you can't do a workout, you say why and the System issues another one for the
  same stat. If it is too much today, it cuts it.
- **Ranks are exams.** Stats open the exam; passing every task in one day is the rank.
- **The server pays.** A device counts and confirms. XP, stats and ranks are worked out on the
  server, by the same functions the phone reads, so every screen agrees.
- **It works without signal.** The day, the count and a confirmation wait on the phone or the
  watch until there is some.
- **Colour is data.** The interface is cold blue. Today's effort heats it, from blue to gold,
  and nothing else is warm.
- **The System has no voice.** It is a pop-up with text: what happened and what it changes.

All of it, with its numbers, is in [docs/concept.md](docs/concept.md).

## What is here

- [`packages/rules`](packages/rules): the game's rules as plain TypeScript, with tests: the
  scale every stat shares, the workouts and how each one is done, issuing a day, paying a
  confirmation, exams, rest and units. The phone, the server and the web read the same functions.
- [`apps/mobile`](apps/mobile): the app for iOS and Android and the web page, in one Expo
  project. Widgets and the Live Activity are React too; the Apple Watch app and its face are
  SwiftUI, in [`targets/`](apps/mobile/targets).
- [`apps/wear`](apps/wear): the watch app for people with an Android phone, with its tile and its
  complication, in Kotlin and Compose. A Gradle project of its own.
- [`supabase`](supabase): the server. A person can read their own rows and write one thing, how
  far a quest has got; five Edge Functions run the rules and pay, one transaction each.
- [`docs`](docs): the [concept](docs/concept.md), the [design](docs/design) (tokens, components
  and the original mockup, as pages to open in a browser), [going live](docs/going-live.md),
  [privacy](docs/privacy.md), and the [first prototype](docs/prototype/first-prototype.html),
  from when it was called Stoke.

## Running it

Node 24 (`.nvmrc`), pnpm 11, a container engine for Supabase, and Xcode for the iPhone and the Apple
Watch, or the Android SDK and Java 17 for Android and its watches.

```sh
pnpm install
pnpm db:start      # the local Supabase, and the address the app reads
pnpm ios           # builds the app onto a simulator and starts Metro on 8083
pnpm demo          # a character with weeks behind it: sign in with demo@example.test, code at 127.0.0.1:55324
```

For a Wear OS watch or its emulator, connected with `adb`:

```sh
pnpm wear          # builds the watch app and installs it
pnpm wear:day      # gives it a day to play, with no phone beside it
```

The app needs a development build; Expo Go cannot run it. The web page opens at
<http://localhost:8083> once Metro is up.

```sh
pnpm test          # the rules and the app's own logic
pnpm test:server   # days played end to end on the local server, and everything it must refuse
pnpm lint && pnpm typecheck && pnpm typecheck:server && pnpm typecheck:watch
pnpm wear:check    # the Wear OS app: its tests, its lint and the build
maestro test .maestro/first-day.yaml   # the first day, on a phone
```

GitHub runs all but the last on every push; each watch app is checked when its code changes. The
pictures on this page are the app's own, made by [`docs/screenshots/make.sh`](docs/screenshots/make.sh).
