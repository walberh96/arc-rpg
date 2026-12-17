# Arc RPG

A fitness app that plays like a role-playing game. You are the player character: the System
issues a daily quest, you do it and confirm it, and your numbers go up. Stats are measured
from what your body can do, levels come from XP, and each rank from E to S is earned by
passing an exam.

**Status:** scaffolded. The rules are code; the app's screens are still to be built from the
design.

## The repo

- `apps/mobile`: the phone app (Expo, Expo Router). The Apple Watch app and the widgets will
  be SwiftUI targets inside it.
- `packages/rules`: the game's rules, shared by the app and the server.
- `supabase/`: the backend, run locally in containers.
- [docs/concept.md](docs/concept.md): the idea as rules and numbers.
- [docs/design/](docs/design/): `arc-rpg.css` (tokens and base components),
  `design-system.html` and `phone-mockup.html`. Open the two pages in a browser.
- [docs/prototype/first-prototype.html](docs/prototype/first-prototype.html): the first
  prototype, where the idea was read from. It carries the app's first working name, Stoke.

## Running it

Node 24 (`.nvmrc`), pnpm 11, Xcode, and a container engine for Supabase.

```sh
pnpm install
pnpm db:start   # local Supabase on 55321 (API) and 55322 (Postgres)
pnpm ios        # builds the development build and starts Metro on 8083
pnpm test       # the rules' tests
```

The app needs a development build; Expo Go cannot run it.
