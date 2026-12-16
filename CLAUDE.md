# CLAUDE.md — Stoke

A fitness app that plays like a role-playing game: `walberh96/stoke`, private, at
`~/Projects/Personal/Stoke`. A pnpm monorepo, scaffolded on 2026-12-16; the app itself is
still to be built from the design.

## Where things are

- `apps/mobile`: the phone app, Expo with Expo Router (routes in `src/app/`). Expo's own
  notes for agents are in its `AGENTS.md`.
- `packages/rules` (`@stoke/rules`): the rules of `docs/concept.md` as plain TypeScript, with
  no build step. The phone, the server and the web read the same functions.
- `supabase/`: the local Supabase (`config.jsonc`), its migrations and Edge Functions.
- `docs/`: the idea (`concept.md`), the design (`design/`) and the first prototype.

## Commands

```sh
dev up stoke          # Supabase in containers, then Metro on :8083 in its Rex tab
dev down stoke --all  # stops both
pnpm ios              # builds the development build onto the Stoke simulator
pnpm test             # the rules' tests (Node's own test runner)
pnpm typecheck        # the app, and the rules through it
```

## Rules of this project

- **The stack is Expo and Supabase** (decided 2026-12-16). The Apple Watch app, its
  complications and the Lock Screen widgets cannot be React Native: they are SwiftUI targets
  inside the same Expo project, through `@bacons/apple-targets`, and they talk to the same
  Supabase. HealthKit and those targets need a development build, never Expo Go.
- **Ports of its own:** Metro on 8083 and Supabase on 55320-55329. 8081, 8082 and 5432x
  belong to other projects on this Mac. Its simulator is the device named Stoke; never use
  another project's.
- **The server pays.** XP, stat progress and ranks are paid on Supabase, from
  `@stoke/rules`, so the phone, the watch and the web always agree. A device counts and
  confirms; it never grants.
- **`ios/` and `android/` are generated** (`expo prebuild`): never edit them, never commit
  them. Native settings go in `app.json` or a config plugin.
- **The idea is [docs/concept.md](docs/concept.md)**: the loop, the rules and their numbers,
  and what was decided against. A rule that changes is changed there first, then in
  `packages/rules` with its test.
- **The design is [docs/design/](docs/design/).** `stoke.css` is the one source of tokens and
  base components; `phone-mockup.html` and `design-system.html` are built only from it. A new
  colour, size or component goes into `stoke.css` first, then into a screen. Its four rules:
  thermal colour is today's effort and nothing else, no state by colour alone, 48px targets,
  no text under 13px.
- **The System is a pop-up with text.** It has no voice and no personality.
- **The prototype shows the idea, not the design.**
  `docs/prototype/stoke-fitness-rpg.html` is where the concept was read from: do not copy its
  screens.
- **The two design pages are also published** as claude.ai artifacts for him to look at; the
  vault's note of the project has their links. After changing a page, publish it again with
  `stoke.css` beside it.
- **Commits carry no `Co-Authored-By` trailer** and no "Generated with" footer. A commit
  message is a sentence that says what changed.
