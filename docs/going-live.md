# Going live

What it takes to go from this repo to a character on somebody's phone. Everything runs locally
today and nothing has been deployed: the functions were bundled with the hosted runtime's own
image, and the rest of these steps come from the documentation and have not been run.

Four accounts are needed, and only a person can open them: Supabase, the Apple Developer Program,
Google Play Console for Android and its watches, and somewhere to send email from (any SMTP
service).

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
          "pass": "env(SMTP_PASS)", "admin_email": "<sender>", "sender_name": "Rankborn"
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

## 2. The iPhone and the Apple Watch

1. In `apps/mobile/app.json`, add the team's id as `ios.appleTeamId`.
2. In the Apple Developer account, four identifiers: `com.walberh96.rankborn`, its `.watch`, its
   `.watch.face` and its `.ExpoWidgetsTarget`. All four share the App Group
   `group.com.walberh96.rankborn`, and the first one also has HealthKit. EAS can make them when it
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
health and fitness data, and an id; none of it is used to track anybody. It also asks every health
and fitness app to [declare whether it is a regulated medical
device](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information/),
and whether the publisher is a trader in the European Union.

## 3. Android and its watches

The phone's app and the watch's are two builds of one listing. They find each other only when both
have the same package, which is set, and the same signature, which is step 2.

1. The phone's app, with the two values of the section before:

   ```sh
   eas build -p android --profile production
   ```

2. The watch's app is a Gradle project of its own, [`apps/wear`](../apps/wear), and EAS does not
   build it. Sign it with the same upload key: `eas credentials`, Android, then the option that
   downloads the credentials to `credentials.json`. Write what it says into
   `apps/wear/keystore.properties`, which git ignores as it does the keystore:

   ```properties
   storeFile=<the path to the .jks>
   storePassword=…
   keyAlias=…
   keyPassword=…
   ```

   ```sh
   cd apps/wear && ./gradlew bundleRelease   # build/outputs/bundle/release
   ```

   Every upload needs a higher `versionCode` in `apps/wear/build.gradle.kts`. The watch's start at
   300,000,001 so they never meet the phone's: Google Play takes both from one list.
3. In Play Console, one app. Under its form factors add Wear OS, and send the watch's bundle to
   [its own track](https://support.google.com/googleplay/android-developer/answer/13295490). Google
   reviews it against [the quality list for
   watches](https://developer.android.com/docs/quality-guidelines/wear-app-quality): the
   description has to say that there is a tile and a complication, and the watch's screenshots are
   square, with no frame around them.
4. Three declarations in "App content": what is collected, which is in [privacy.md](privacy.md); the
   [health apps form](https://support.google.com/googleplay/android-developer/answer/14738291), for
   activity and fitness; and the [foreground
   service](https://support.google.com/googleplay/android-developer/answer/13392821) of type health
   that keeps a quest's timer running on the watch, with a video of it.
5. A personal account opened since November 2023 needs [12 people in a closed test for 14
   days](https://support.google.com/googleplay/android-developer/answer/14151465) before the app can
   be public. Start it early.

**A real watch first.** It needs no store: turn on wireless debugging in the watch's developer
options, `adb pair` it, then `pnpm wear` with the phone's development build on its phone. Only there
can these be checked: a Galaxy Watch's bezel, the double pinch, how the vibration feels, TalkBack,
the battery a timer takes, and the phone and the watch joined by their own app. On emulators they
were joined by hand.

## 4. The web page

```sh
EXPO_PUBLIC_SUPABASE_URL=… EXPO_PUBLIC_SUPABASE_KEY=… pnpm export:web
```

It leaves the page in `apps/mobile/dist`, for any static host. Every address must answer with
`index.html`, except three pages the stores ask for, which are not written yet: the privacy policy,
a way to get help, and [how to delete an account and its data without the
app](https://support.google.com/googleplay/android-developer/answer/13327111). The functions accept a call from any page, because what they check is the
person's token and never a cookie.

## 5. Before inviting anyone

- **Someone who trains people reads the workouts.** Nobody has: the table in
  `packages/rules/src/workouts.ts`, the how-tos beside it and what each workout is worth were
  written from published sources, and no trainer or physiotherapist has reviewed them.
- **A license**, if others may use the code. Without one, nobody may.
- **A privacy policy at a public address.** Apple and Google ask for one; [privacy.md](privacy.md) is the
  draft. Google also wants it [linked inside the
  app](https://support.google.com/googleplay/android-developer/answer/9859455), and the app has no link to it yet.
- **The name.** On 2026-12-26 no app was called Rankborn on the US App Store, Google Play or Steam, and
  rankborn.com and rankborn.app were free. Still open: the US trademark office's own search
  (tmsearch.uspto.gov), the stores of other countries, and registering the two domains.
