# CLAUDE.md — Rankborn

A fitness app that plays like a role-playing game: `walberh96/rankborn`, public, at
`~/Projects/Personal/rankborn`. A pnpm monorepo, scaffolded on 2026-12-16; the app's first
loop was built on 2026-12-17, and the rest on 2026-12-24 and 25: live tests, 102 workouts with a
moving figure each, history, notices, widgets, Apple Health, the web page, the Apple Watch app,
Android and its watches. It was called Stoke until 2026-12-17 and Arc RPG until
2026-12-26.

## Where things are

Every file opens with a comment that says what it is for: read that before guessing.

- `apps/mobile`: the phone app and the web page, Expo with Expo Router. Expo's own notes for agents
  are in its `AGENTS.md`.
  - `src/app/`, the routes: `index` (the welcome), `create` (the six steps), `signin` (an email and
    its code), `(tabs)/` with `today`, `character` and `body`, `quest/[id]` (counting, How, the
    swap, confirming), `history`, `log`. `_layout.web.tsx` and `index.web.tsx` are the web page:
    one read-only page, its parts in `src/web/`.
  - `src/components/`: `ui.tsx` (the base components of `rankborn.css`), `LiveTest`, `Exam`,
    `Reward`, `News`, `Scan`, `Figure`, `form` and the rest.
  - `src/lib/`: `game.tsx` (today's data shared by every screen, and `act()`), `counts.ts` (what is
    counted on this phone), `outside.ts` (what leaves the app when the day changes: notices,
    widgets, watch), `live.ts` (a running timer or rest outside the app), `glance.ts` and
    `wrist.ts` (the day in words for the widgets and the watches), `wristTalk.ts` (what a watch asks
    the phone, over `wristLink.ts`: WatchConnectivity or Google's Data Layer), `wristTask.android.ts`
    (the same with the app closed, started by `index.js`), `health.ts`, `words.ts`,
    `theme.ts` (the tokens of `rankborn.css`), `supabase.ts`. A `.web.ts` beside a file is its
    version for a browser.
  - `src/widgets/`: the widgets and the Live Activity, in React with `expo-widgets`:
    `TodayQuest.tsx` for iOS, `TodayQuest.android.tsx` for Android.
  - `targets/`: the Apple Watch app and its face, in SwiftUI. `targets/_shared/Wrist.swift` reads
    what `src/lib/wrist.ts` writes: change the two together, and `apps/wear`'s `Wrist.kt`.
  - `modules/wear-link/`: the phone's end of Google's Data Layer, an Expo module for Android.
- `apps/wear`: the watch app for Android phones (Galaxy Watch4 and later, any Wear OS 3+), Kotlin and
  Compose, a Gradle project of its own that pnpm does not see. `Store.kt` is its side of the game,
  `Phone.kt` the Data Layer, `Wrist.kt` what the phone sends, `QuestScreen.kt` the count,
  `LiveService.kt` a timer or a rest with the wrist down, `Face.kt` the complication and
  `TodayTile.kt` the tile. `day.ts` makes the day it is tested with from the phone's own code.
- `packages/rules` (`@rankborn/rules`): the rules of `docs/concept.md` as plain TypeScript, with
  no build step: `scale.ts` (stats, ranks, levels), `units.ts`, `workouts.ts` (the table and
  the day's pick), `game.ts` (a character, issuing a day with decay, paying a confirmation,
  points, settings, swaps, full rest), `exam.ts` (measuring, benchmarks and rank exams),
  `howto.ts` with `howto/` and `figure.ts` (the steps, the mistake and the moving figure of each
  workout; the server never loads them). Pure functions; relative imports carry their `.ts`, for
  Node, Deno and Metro alike.
- `supabase/`: the local Supabase (`config.jsonc`) and its `README.md`. `migrations/` holds the
  character, the day's quests, the System log and the weights, with row-level security.
  `functions/` holds `create-character`, `today`, `confirm-quest`, `act` (every other action:
  points, re-tests, settings, swaps, exams, rest) and `delete-account` (Deno), which import the
  rules from `packages/rules` and write through one transaction each (`_shared/server.ts`).
  `templates/` holds the emails, which carry a 6-digit code: the app has no web page for a link.
  `server.test.ts` is the end-to-end check, and `demo.ts` makes a character with weeks behind it.
- `docs/`: the idea (`concept.md`), the design (`design/`), what is left to publish it
  (`going-live.md`), what it keeps about a person (`privacy.md`) and the first prototype.
- `.maestro/first-day.yaml`: the first day played on a simulator, iOS or Android, from the welcome to
  deleting the character.

## Commands

```sh
dev up rankborn        # Supabase in containers, then Metro on :8083 in its Rex tab
pnpm env:local        # writes apps/mobile/.env.local (git-ignored) from the running Supabase; db:start runs it
dev down rankborn --all  # stops both
pnpm ios              # builds the development build onto the Rankborn simulator
pnpm demo             # makes "Kestrel", a character with weeks behind it: demo@example.test, code in the local inbox (:55324)
pnpm test             # the rules' tests and the app's (Node's own test runner)
pnpm test:server      # the server's end-to-end check; the local Supabase must be up
pnpm lint             # ESLint with Expo's rules
pnpm typecheck        # the app and the web page, and the rules through them
pnpm typecheck:server # the Edge Functions, with Deno
pnpm typecheck:watch  # the watch's Swift, without building the app
pnpm wear             # builds the Wear OS app onto the watch or emulator that adb sees
pnpm wear:check       # its tests, its lint (a warning fails it) and the build
pnpm wear:day         # gives that watch a sample day, with no phone beside it (debug build)
pnpm export:web       # the web page as files, in apps/mobile/dist
maestro test .maestro/first-day.yaml   # the first day on the booted simulator; Metro must be up
pnpm exec supabase migration up   # applies a new migration to the local database
```

A push runs `.github/workflows/check.yml`: the rules, lint, types and the web export, and the server
played end to end. `watch.yml` checks the Apple Watch's types on a Mac when its code changes, and
`wear.yml` runs `wear:check` when `apps/wear` does.

## Rules of this project

- **The stack is Expo and Supabase** (decided 2026-12-16). The Apple Watch app and its
  complications cannot be React Native: they are SwiftUI targets inside the same Expo project,
  through `@bacons/apple-targets`, and they talk to the same Supabase. The phone's widgets and the
  Live Activity are React, through `expo-widgets` (since 2026-12-24). HealthKit, the widgets and
  the watch need a development build, never Expo Go.
- **Ports of its own:** Metro on 8083 and Supabase on 55320-55329. 8081, 8082 and 5432x
  belong to other projects on this Mac. Its simulators are the devices named Rankborn and Rankborn
  Watch, paired; never use another project's.
- **The server pays.** XP, stat progress and ranks are paid on Supabase, from
  `@rankborn/rules`, so the phone, the watch and the web always agree. A device counts and
  confirms; it never grants: a client reads its own rows and writes only a quest's progress.
  Game logic goes in `packages/rules` with its test, never in a function or in SQL.
- **The local edge runtime mounts each rules file it imports**, one by one, when the stack
  starts. After adding a module to `packages/rules`, restart it (`pnpm db:stop`, then
  `pnpm db:start`), or the functions fail to load.
- **The repo is public.** No key goes into a file: the server check reads the local keys
  from `supabase status` as it runs.
- **Only the auth server's own "no" signs anybody out.** An anonymous character has no other way
  back, so `supabase.ts` turns an outage, a busy gateway or a mute network into `Offline` (its
  test runs the real module): ask through `signedIn()`, `call()` and `rows()`, never `getSession()`.
  What was counted or confirmed on the phone is never lost to a server's answer: it is put over it.
- **A note that appears is said aloud**: write it in `Said` (`ui.tsx`), or call `say()`.
- **Sign-in starts anonymous**: the app makes an anonymous Supabase user and keeps its
  session on the device (expo-sqlite's localStorage). Body links an email to it (a code
  confirms it where confirmations are on); "I already have one" opens it on another phone
  with a code. Sign in with Apple needs the Apple Developer account, still to come.
- **The app reads its Supabase address from `apps/mobile/.env.local`**, written by
  `pnpm env:local`; it is never committed. Restart Metro after writing it. Its key is the
  publishable one (`EXPO_PUBLIC_SUPABASE_KEY`): Supabase retires `anon` and `service_role` in 2027.
- **The Apple Watch app** is built with the phone's: `pnpm exec expo prebuild -p ios`, then the
  `Rankborn` scheme in Xcode onto the pair. A new target or a new file in `targets/` needs the
  prebuild again.
- **Android** builds with `pnpm exec expo prebuild -p android` and `./gradlew :app:assembleDebug
  -PreactNativeArchitectures=arm64-v8a` in `apps/mobile/android`, with
  `ANDROID_HOME=/opt/homebrew/share/android-commandlinetools`. The phone reaches this Mac after
  `adb reverse tcp:8083 tcp:8083` and `adb reverse tcp:55321 tcp:55321`. A Back press closes what is
  on top: a new pop-up takes `onBack`, a screen with its own way out calls `useBack`.
  A release build talks to the local server only with `android:usesCleartextTraffic="true"` put by
  hand in the generated manifest. The emulator is not kept on this Mac (it and Gradle's cache take
  8 GB). It comes back with `sdkmanager "emulator" "system-images;android-36;google_apis;arm64-v8a"` and
  `avdmanager create avd -n Rankborn -d pixel_8 -k "system-images;android-36;google_apis;arm64-v8a"`, both
  in `$ANDROID_HOME/cmdline-tools/latest/bin`, and starts with `$ANDROID_HOME/emulator/emulator -avd
  Rankborn`.
- **The Wear OS app** finds the phone only with the same package and the same key: its debug build
  signs with the generated `apps/mobile/android/app/debug.keystore`, so prebuild Android first. Phone
  and watch update apart: a new field in what the phone sends needs a default in `Wrist.kt`, and
  `apps/wear/src/test/resources/wrist.json` made again (`node apps/wear/day.ts 2026-12-14 > …`; a test
  of the phone's fails until it is). What a library added lately can be missing
  on Wear OS 3 and stop the app there: try it on that emulator too. A release build of the watch talks to
  no local server: it goes through the phone. Two emulators are joined only by hand: `tools/wear-pair` in the vault's folder of
  the project does it and says how. The watches come back with
  `sdkmanager "system-images;android-37.0;android-wear-signed;arm64-v8a"` (Wear OS 3 is
  `system-images;android-30;android-wear;arm64-v8a`) and `avdmanager create avd -n Rankborn_Watch -d wearos_large_round -k <that image>`.
- **When the app runs code older than the files**, Metro kept a stale copy (it happened
  twice on 2026-12-17): restart it with `--clear` (`pnpm exec expo start --port 8083
  --dev-client --clear` in `apps/mobile`) and reopen the app before debugging anything.
- **Units** are imperial or metric, the person's choice. Values are stored in metric (kg, cm,
  km) and converted on display with `units.ts`.
- **`ios/` and `android/` are generated** (`expo prebuild`): never edit them, never commit
  them. Native settings go in `app.json` or a config plugin.
- **The idea is [docs/concept.md](docs/concept.md)**: the loop, the rules and their numbers,
  and what was decided against. A rule that changes is changed there first, then in
  `packages/rules` with its test.
- **The design is [docs/design/](docs/design/).** `rankborn.css` is the one source of tokens and
  base components; `phone-mockup.html` and `design-system.html` are built only from it. A new
  colour, size or component goes into `rankborn.css` first, then into
  `apps/mobile/src/lib/theme.ts` or `ui.tsx`, then into a screen. Its four rules:
  thermal colour is today's effort and nothing else, no state by colour alone, 48px targets,
  no text under 13px. The look he chose on 2026-12-17: dark blue, cut-corner panels, Chakra
  Petch, a body-scan figure as the character sheet. **The name and the logo are drawn, never typed**
  (2026-12-26): `docs/design/brand.mjs` is their one source and writes the SVGs, the app's
  `brand.ts` and the Wear OS drawables; `make-icons.sh` runs it and makes the icons.
- **The README's pictures are the app's own** (`docs/screenshots/`). `make.sh` plays the demo's day
  on the simulator with `app.yaml`, draws the moving figures from the rules and builds the
  banner; the Lock Screen, the Home Screen, the watch, Android and the web are taken by hand and
  framed with `make.sh frame`. Run it when a screen changes, never on a Sunday (the demo rests).
- **The System is a pop-up with text.** It has no voice and no personality.
- **The prototype shows the idea, not the design.**
  `docs/prototype/first-prototype.html` is where the concept was read from: do not copy its
  screens. It still carries the first working name, Stoke; the app is Rankborn since
  2026-12-26.
- **The two design pages are also published** as claude.ai artifacts for him to look at; the
  vault's note of the project has their links. After changing a page, publish it again with
  `rankborn.css` and `brand/` beside it.
- **Commits carry no `Co-Authored-By` trailer** and no "Generated with" footer. A commit
  message is a sentence that says what changed.
