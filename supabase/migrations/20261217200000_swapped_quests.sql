-- "I can't do this today": a quest swapped for the day keeps the workout it replaced, so the app can say so.
alter table public.quests add column swapped_from text;
