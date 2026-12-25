-- Why a quest was swapped, each time it was: swapped again the same day, the next workout avoids them all.
alter table public.quests add column reasons text[] not null default '{}';

-- Row-level security does not reach deletions: Realtime tells every listener the key of a row that is gone. The web
-- page follows new rows and changes only, so deletions are not sent at all.
alter publication supabase_realtime set (publish = 'insert, update');
