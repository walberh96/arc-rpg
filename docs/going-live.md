# Going live

What it takes to go from this repo to a character on somebody's phone. Everything runs locally
today and nothing has been deployed: the functions were bundled with the hosted runtime's own
image, and the rest of these steps come from the documentation and have not been run.

Three accounts are needed, and only a person can open them: Supabase, the Apple Developer
Program, and somewhere to send email from (any SMTP service).

## 1. The server

Make a project at [supabase.com](https://supabase.com/dashboard), near the people who will
play. Then, from the root of the repo:

```sh
pnpm exec supabase login
pnpm exec supabase link --project-ref <ref>
pnpm exec supabase db push            # the migrations
pnpm exec supabase functions deploy   # the functions, with packages/rules inside them
```

The functions need no secret of their own: they use the project's address and its database
connection, which Supabase gives them.

**The settings.** `supabase/config.jsonc` describes the local server, so three of its values
are wrong for a public one. Give the hosted project its own, at the end of that file:

```jsonc
"remotes": {
  "production": {
    "project_id": "<ref>",
    "auth": {
      "site_url": "https://<the web page>",
      "additional_redirect_urls": [],
      "rate_limit": { "email_sent": 30 },
      "email": {
        "max_frequency": "1m",
        "smtp": {
          "enabled": true, "host": "<host>", "port": 587, "user": "<user>",
          "pass": "env(SMTP_PASS)", "admin_email": "<sender>", "sender_name": "Arc RPG"
        }
      }
    }
  }
}
```

```sh
pnpm exec supabase config diff   # what would change there
pnpm exec supabase config push   # shows it again, and asks
```

Three settings the app cannot do without, all of them in that file already:

- **Anonymous sign-ins on.** A character is made without an email.
- **Email confirmations on.** A mistyped address would otherwise keep the character under
  someone else's email.
- **The two email templates.** They carry a 6-digit code; the app has no page for a link.

**The email.** Supabase's own service only writes to members of the project's team, two
messages an hour, so without an SMTP server nobody else can link an email or sign in on
another phone ([its limits](https://supabase.com/docs/guides/auth/auth-smtp)).

**Old anonymous accounts.** Supabase suggests a query that deletes every anonymous account
older than 30 days. Never run it here: an anonymous account is a character that someone may
play every day. This one takes only those that confirmed nothing in a year:

```sql
delete from auth.users u
where u.is_anonymous and u.created_at < now() - interval '30 days'
  and not exists (
    select 1 from public.quests q
    where q.user_id = u.id and q.confirmed_at > now() - interval '1 year'
  );
```

**Abuse.** Making accounts is limited to 30 an hour from one IP address. Supabase can also ask for
a CAPTCHA; the app does not send one, so turning it on would close the door to new characters
until it does.

## 2. The phone and the watch

1. In `apps/mobile/app.json`, add the team's id as `ios.appleTeamId`.
2. In the Apple Developer account, four identifiers: `com.walberh96.arcrpg`, its `.watch`, its
   `.watch.face` and its `.ExpoWidgetsTarget`. All four share the App Group
   `group.com.walberh96.arcrpg`, and the first one also has HealthKit. EAS can make them when it
   signs the build.
3. The app reads the server's address when it is built. Both values are public by design:

   ```sh
   npx eas-cli@latest init
   eas build:configure
   eas env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --environment production --visibility plaintext
   eas env:set --name EXPO_PUBLIC_SUPABASE_KEY --value <the publishable key> --environment production --visibility plaintext
   eas build -p ios --profile production
   eas submit -p ios
   ```

4. TestFlight first. A real phone and a real watch are the only place to check what a simulator
   cannot do: VoiceOver, a notification with the phone locked, Health with real workouts, the
   crown and the double tap.

App Store Connect asks what the app collects. The answer is in [privacy.md](privacy.md) and, as
Apple names it, in `ios.privacyManifests` of `app.json`: a name, an email if the person links one,
health and fitness data, and an id; none of it is used to track anybody.

## 3. The web page

```sh
EXPO_PUBLIC_SUPABASE_URL=… EXPO_PUBLIC_SUPABASE_KEY=… pnpm export:web
```

It leaves the page in `apps/mobile/dist`, for any static host. Every address must answer with
`index.html`. The functions accept a call from any page, because what they check is the
person's token and never a cookie.

## 4. Before inviting anyone

- **Someone who trains people reads the workouts.** Nobody has: the table in
  `packages/rules/src/workouts.ts`, the how-tos beside it and what each workout is worth were
  written from published sources, and no trainer or physiotherapist has reviewed them.
- **A license**, if others may use the code. Without one, nobody may.
- **A privacy policy at a public address.** Apple asks for one; [privacy.md](privacy.md) is the
  draft.
- **The name.** Whether Arc RPG is free in the stores and as a trademark is still open.
