# CLAUDE.md — Arc RPG

A fitness app that plays like a role-playing game: `walberh96/arc-rpg`, public, at
`~/Projects/Personal/arc-rpg`. A pnpm monorepo, scaffolded on 2026-12-16; the app's whole
first loop was built on 2026-12-17: creating the character, Today, quests, swaps, the
moments, Character, Body, rank exams and an account kept by email.
It was called Stoke until 2026-12-17.

## Where things are

- `apps/mobile`: the phone app, Expo with Expo Router. Expo's own notes for agents are in its
  `AGENTS.md`. Routes in `src/app/`: `index` (signs in, then the welcome or Today), `create`
  (the six steps), `signin` (an email and its code), `today` (the quests and the rank exam),
  `character` (points, re-tests), `body` (settings and the account), `quest/[id]` (counting,
  How, the swap, confirming, the moments). `src/lib/`: `supabase.ts` (the client and `call()`),
  `game.tsx` (today's data shared by every screen, and `act()`), `theme.ts` (the tokens of
  `arc-rpg.css`), `howto.ts` (each workout's how-to and the swap reasons). `src/components/`:
  `ui.tsx` (the cut panel, bars, buttons, the System window, the sheet, the moment, the mark,
  the tabs), `form.tsx` (field, pick, rest days) and `Scan.tsx` (the body scan).
- `packages/rules` (`@arc-rpg/rules`): the rules of `docs/concept.md` as plain TypeScript, with
  no build step: `scale.ts` (stats, ranks, levels), `units.ts`, `workouts.ts` (the table and
  the day's pick), `game.ts` (a character, issuing a day with decay, paying a confirmation,
  points, re-tests, settings, swaps), `exam.ts` (rank exams). Pure
  functions; relative imports carry their `.ts`, for Node, Deno and Metro alike.
- `supabase/`: the local Supabase (`config.jsonc`). `migrations/` holds the character, the
  day's quests and the System log, with row-level security. `functions/` holds
  `create-character`, `today`, `confirm-quest` and `act` (every other action: points,
  re-tests, settings, swaps, exams) (Deno), which import the rules from `packages/rules` and
  write through one transaction each (`_shared/server.ts`). `templates/` holds the emails,
  which carry a 6-digit code: the app has no web page for a link. `server.test.ts` is the
  end-to-end check.
- `docs/`: the idea (`concept.md`), the design (`design/`) and the first prototype.

## Commands

```sh
dev up arc-rpg        # Supabase in containers, then Metro on :8083 in its Rex tab
pnpm env:local        # writes apps/mobile/.env.local (git-ignored) from the running Supabase; db:start runs it
dev down arc-rpg --all  # stops both
pnpm ios              # builds the development build onto the Arc RPG simulator
pnpm test             # the rules' tests (Node's own test runner)
pnpm test:server      # the server's end-to-end check; the local Supabase must be up
pnpm typecheck        # the app, and the rules through it
pnpm typecheck:server # the Edge Functions, with Deno
pnpm exec supabase migration up   # applies a new migration to the local database
```

## Rules of this project

- **The stack is Expo and Supabase** (decided 2026-12-16). The Apple Watch app, its
  complications and the Lock Screen widgets cannot be React Native: they are SwiftUI targets
  inside the same Expo project, through `@bacons/apple-targets`, and they talk to the same
  Supabase. HealthKit and those targets need a development build, never Expo Go.
- **Ports of its own:** Metro on 8083 and Supabase on 55320-55329. 8081, 8082 and 5432x
  belong to other projects on this Mac. Its simulator is the device named Arc RPG; never use
  another project's.
- **The server pays.** XP, stat progress and ranks are paid on Supabase, from
  `@arc-rpg/rules`, so the phone, the watch and the web always agree. A device counts and
  confirms; it never grants: a client reads its own rows and writes only a quest's progress.
  Game logic goes in `packages/rules` with its test, never in a function or in SQL.
- **The local edge runtime mounts each rules file it imports**, one by one, when the stack
  starts. After adding a module to `packages/rules`, restart it (`pnpm db:stop`, then
  `pnpm db:start`), or the functions fail to load.
- **The repo is public.** No key goes into a file: the server check reads the local keys
  from `supabase status` as it runs.
- **Sign-in starts anonymous**: the app makes an anonymous Supabase user and keeps its
  session on the device (expo-sqlite's localStorage). Body links an email to it (a code
  confirms it where confirmations are on); "I already have one" opens it on another phone
  with a code. Sign in with Apple needs the Apple Developer account, still to come.
- **The app reads its Supabase address from `apps/mobile/.env.local`**, written by
  `pnpm env:local`; it is never committed. Restart Metro after writing it.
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
- **The design is [docs/design/](docs/design/).** `arc-rpg.css` is the one source of tokens and
  base components; `phone-mockup.html` and `design-system.html` are built only from it. A new
  colour, size or component goes into `arc-rpg.css` first, then into
  `apps/mobile/src/lib/theme.ts` or `ui.tsx`, then into a screen. Its four rules:
  thermal colour is today's effort and nothing else, no state by colour alone, 48px targets,
  no text under 13px. The look he chose on 2026-12-17: dark blue, cut-corner panels, Chakra
  Petch, a body-scan figure as the character sheet, an open arc as the mark.
- **The pictures in `docs/screenshots/`** are made from the mockup by
  `docs/screenshots/make.sh` (`phone-mockup.html?shot#<scene>` draws the phone alone). Run it
  after the mockup changes; the README shows them.
- **The System is a pop-up with text.** It has no voice and no personality.
- **The prototype shows the idea, not the design.**
  `docs/prototype/first-prototype.html` is where the concept was read from: do not copy its
  screens. It still carries the first working name, Stoke; the app is Arc RPG since
  2026-12-17.
- **The two design pages are also published** as claude.ai artifacts for him to look at; the
  vault's note of the project has their links. After changing a page, publish it again with
  `arc-rpg.css` beside it.
- **Commits carry no `Co-Authored-By` trailer** and no "Generated with" footer. A commit
  message is a sentence that says what changed.
