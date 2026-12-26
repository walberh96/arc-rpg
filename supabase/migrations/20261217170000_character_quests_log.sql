-- The character, the day's quests and the System log.
--
-- A device counts and confirms; only the server pays (docs/concept.md). So a signed-in person
-- may read their own rows and write one thing: the progress of a quest that is not confirmed.
-- XP, level, stats, rank and streak live in characters.state and are written only by the Edge
-- Functions, which connect as the tables' owner and run the rules of @rankborn/rules.

create table public.characters (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  units text not null default 'imperial' check (units in ('imperial', 'metric')),
  -- Where the person is: it decides which calendar day is "today" and when the day closes.
  timezone text not null default 'UTC',
  -- Stored in metric, shown in the person's units.
  height_cm numeric check (height_cm > 0),
  weight_kg numeric check (weight_kg > 0),
  -- The Character of @rankborn/rules, as it is: level, XP, points, rank, streak, stats, limits, gear, rest days.
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.characters (user_id) on delete cascade,
  day date not null,
  stat text not null check (stat in ('str', 'cor', 'agi', 'sta')),
  workout text not null,
  unit text not null check (unit in ('reps', 'minutes')),
  goal numeric not null check (goal > 0),
  progress numeric not null default 0 check (progress >= 0 and progress <= goal),
  confirmed_at timestamptz,
  unique (user_id, day, stat)
);

-- The System log: what was issued and what was paid, newest first on the character sheet.
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.characters (user_id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,
  data jsonb not null default '{}'::jsonb
);
create index events_user_at on public.events (user_id, at desc);

alter table public.characters enable row level security;
alter table public.quests enable row level security;
alter table public.events enable row level security;

revoke all on public.characters, public.quests, public.events from anon, authenticated;
grant select on public.characters, public.quests, public.events to authenticated;
grant update (progress) on public.quests to authenticated;

create policy "read your own character" on public.characters
  for select to authenticated using (user_id = (select auth.uid()));

create policy "read your own quests" on public.quests
  for select to authenticated using (user_id = (select auth.uid()));

create policy "count on a quest that is not confirmed" on public.quests
  for update to authenticated
  using (user_id = (select auth.uid()) and confirmed_at is null)
  with check (user_id = (select auth.uid()) and confirmed_at is null);

create policy "read your own log" on public.events
  for select to authenticated using (user_id = (select auth.uid()));
