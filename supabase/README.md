# Supabase

The backend of Rankborn, run locally in containers (`pnpm db:start`, ports 55320 to 55329). What
it takes to run it for real is in [../docs/going-live.md](../docs/going-live.md).

- `migrations/`: four tables (the character, the day's quests, the System log and the weights)
  and a view that adds up everything done. Row-level security lets a signed-in person read their
  own rows and write one thing: the progress of a quest that is not confirmed. The web page hears
  when a quest or the character changes, and never of a deletion, which Realtime would tell to
  anybody signed in.
- `functions/`: the Edge Functions, which pay. Each is a signed-in POST to
  `/functions/v1/<name>`, and answers a refusal with a code and a reason:
  - `create-character`: makes the person's character from the starting test and issues its
    first day. Body: `name`, and optionally `units`, `timezone`, `offset`, `heightCm`, `weightKg`,
    `test`, `tier`, `limits`, `gear`, `restDays`.
  - `today`: the character and the day's quests, issued the first time they are asked for.
    Body: optionally `timezone`, where the phone is, and `offset` ("-03:00"), used when the
    server does not know that zone.
  - `confirm-quest`: "I did it". Body: `questId`, and optionally the `progress` the device
    counted. Pays once.
  - `act`: everything else a person does. Body: `action` (`place-point`, `retest`, `settings`,
    `weight`, `swap`, `cut`, `rest`, `exam-start`, `exam-task`) and what that action takes, listed
    at the top of the file.
  - `delete-account`: the account and everything kept with it.

  They run the rules of `packages/rules` and do their writes in one transaction, on the locked
  character. They hold no key: they write through the database connection Supabase gives them.
- `templates/`: the emails, with a 6-digit code each.
- `server.test.ts`: the end-to-end check, `pnpm test:server`. It plays days through and tries
  what must be refused. `functions/_shared/server.test.ts` runs with it: what an auth server in
  trouble answers.
- `demo.ts`: `pnpm demo` makes a character with weeks behind it, `demo@example.test`. Its code
  arrives in the local inbox, http://127.0.0.1:55324.

After adding a module to `packages/rules` that a function imports, or a new function, restart the
stack (`pnpm db:stop`, `pnpm db:start`): the edge runtime mounts them when it starts.

Local CLI state (`.temp/`) and any file with secrets stay out of version control.
