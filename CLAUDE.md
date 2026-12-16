# CLAUDE.md — Stoke

A fitness app that plays like a role-playing game: `walberh96/stoke`, private, at
`~/Projects/Personal/Stoke`. Concept and design stage: there is no app code yet.

- **The stack is Expo and Supabase** (decided 2026-12-16). The Apple Watch app, its
  complications and the Lock Screen widgets cannot be React Native: they are SwiftUI targets
  inside the same Expo project, through `@bacons/apple-targets`, and they talk to the same
  Supabase. HealthKit and those targets need a development build, never Expo Go.

- **The idea is [docs/concept.md](docs/concept.md)**: the loop, the rules and their numbers,
  and what was decided against. Read it before proposing anything. A rule that changes is
  changed there first.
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
