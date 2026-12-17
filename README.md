<p align="center">
  <img src="docs/screenshots/banner.webp" alt="Arc RPG: a fitness app that plays like a role-playing game. Three of its screens: today's quests, a finished count and the character sheet." width="100%">
</p>

# Arc RPG

A fitness app that plays like a role-playing game. You are the player character: the System
issues four quests a day, you do them and confirm them, and your numbers go up. Your stats are
measurements of what your body can do today, your level comes from XP, and each rank from E
to S is earned by passing an exam.

> **In development.** The rules are code with tests, the server issues a day and pays a
> confirmation, and the design is a mockup you can tap through. The phone app is a scaffold:
> its screens are still to be built from that design.
> The pictures below are the mockup's.

## How it plays

| | | | |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/today.webp" width="200" alt="Today: level 9, the XP bar, the five stats, a rank exam that is open and the day's quests"> | <img src="docs/screenshots/quest.webp" width="200" alt="A quest in progress: 60 of 100 bicycle crunches, counted in sets of 10"> | <img src="docs/screenshots/ready.webp" width="200" alt="The count is in: the screen turns hot and a button says hold to confirm"> | <img src="docs/screenshots/reward.webp" width="200" alt="A System window: bicycle crunches confirmed, XP and Core moving up"> |
| **Today.** Four quests, one per stat, sized from what you measure. | **A quest.** Tap anywhere to add a set. The screen warms as you go. | **The count is in.** Hold to confirm. Nothing is paid before that. | **The System answers.** A pop-up with what the quest paid. |
| <img src="docs/screenshots/character.webp" width="200" alt="The character sheet: a figure in outline, each part of the body lit by its stat"> | <img src="docs/screenshots/examday.webp" width="200" alt="Exam day for rank D: four tasks, each with I did it and I fell short"> | <img src="docs/screenshots/levelup.webp" width="200" alt="Level 10: three stat points to place"> | <img src="docs/screenshots/lock.webp" width="200" alt="The Lock Screen: a ring with the day's progress and three notifications"> |
| **Your character.** The body is the stat sheet: each part is lit by its stat. | **A rank exam.** Every task in one day. Fall short and you record what you managed. | **A level.** Points to place, kept apart from what your body measures. | **Outside the app.** The day as a ring, and three messages at most. |

## The ideas behind it

- **A stat is a measurement, not a score.** Strength 6 means 60 push-ups in one go. Every stat
  uses the same scale, the rank bars, so a 5 is "at rank C" whichever stat it is.
- **The quest follows the stat.** When a stat rises, its quest grows the next day.
- **No skip.** If you can't do a workout, for good or just today, you say why and the System
  issues another one for the same stat.
- **Ranks are exams.** Stats open the exam; passing every task in one day is the rank.
- **Colour is data.** The interface is cold blue. Today's effort heats it, from blue to gold,
  and nothing else is warm.
- **The System has no voice.** It is a pop-up with text: what happened and what it changes.

All of it, with its numbers, is in [docs/concept.md](docs/concept.md).

## What is here

- [`packages/rules`](packages/rules): the game's rules as plain TypeScript, with tests: the
  scale every stat shares, units, the workout table, issuing a day's quests and paying a
  confirmation. The phone, the server and the web read the same functions.
- [`docs/design`](docs/design): the design. `arc-rpg.css` holds the tokens and the base
  components; `design-system.html` shows them; `phone-mockup.html` is the app in 26 scenes,
  built only from them. Open the two pages in a browser.
- [`apps/mobile`](apps/mobile): the phone app (Expo, Expo Router), a scaffold that builds and
  reads the rules. The Apple Watch app and the widgets will be SwiftUI targets inside it.
- [`supabase`](supabase): the backend, run locally in containers. Three tables (the
  character, the day's quests, the System log) that a client can read but not pay into, and
  three Edge Functions (`create-character`, `today`, `confirm-quest`) that run the rules and
  pay. An end-to-end check plays a day through and tries everything that must be refused.
- [`docs/prototype/first-prototype.html`](docs/prototype/first-prototype.html): the first
  prototype, where the idea was read from. It carries the app's first working name, Stoke.

## Running it

Node 24 (`.nvmrc`), pnpm 11, Xcode, and a container engine for Supabase.

```sh
pnpm install
pnpm test          # the rules' tests
pnpm db:start      # local Supabase on 55321 (API) and 55322 (Postgres)
pnpm test:server   # the server's end-to-end check, against the local Supabase
pnpm ios           # builds the development build and starts Metro on 8083
```

The app needs a development build; Expo Go cannot run it.

The pictures of this page are made from the mockup by `docs/screenshots/make.sh`.
