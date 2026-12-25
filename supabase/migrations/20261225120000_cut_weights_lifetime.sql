-- "It's too much for me today": a quest cut to two thirds. It pays its XP and does not move its stat.
alter table public.quests add column cut boolean not null default false;

-- One weight a day, in kg, from the app or from Apple Health. Written by the server, like the rest.
create table public.weights (
  user_id uuid not null references public.characters (user_id) on delete cascade,
  day date not null,
  kg numeric not null check (kg > 0 and kg <= 500),
  source text not null default 'app' check (source in ('app', 'health')),
  primary key (user_id, day)
);
alter table public.weights enable row level security;
revoke all on public.weights from anon, authenticated;
grant select on public.weights to authenticated;
create policy "read your own weights" on public.weights
  for select to authenticated using (user_id = (select auth.uid()));

-- Everything a person has done, added up by workout. It runs as whoever asks, so row-level security holds.
create view public.lifetime with (security_invoker = true) as
  select user_id, stat, workout, unit, count(*)::int as times, sum(goal) as total, min(day) as first_day, max(day) as last_day
  from public.quests where confirmed_at is not null
  group by user_id, stat, workout, unit;
revoke all on public.lifetime from anon, authenticated;
grant select on public.lifetime to authenticated;
