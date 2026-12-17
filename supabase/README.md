# Supabase

The backend of Arc RPG, run locally in containers (`pnpm db:start`, ports 55320 to 55329).

- `migrations/`: the character, the day's quests and the System log. Row-level security lets
  a signed-in person read their own rows and write one thing: the progress of a quest that is
  not confirmed.
- `functions/`: the Edge Functions, which pay. Each is a signed-in POST to
  `/functions/v1/<name>`:
  - `create-character`: makes the person's character from the starting test and issues its
    first day. Body: `name`, and optionally `units`, `timezone`, `heightCm`, `weightKg`,
    `test`, `tier`, `limits`, `gear`, `restDays`.
  - `today`: the character and the day's quests, issued the first time they are asked for.
  - `confirm-quest`: "I did it". Body: `questId`. Pays once.
  They run the rules of `packages/rules` and do their writes in one transaction.
- `server.test.ts`: the end-to-end check, `pnpm test:server`.

Local CLI state (`.temp/`) and any file with secrets stay out of version control.
