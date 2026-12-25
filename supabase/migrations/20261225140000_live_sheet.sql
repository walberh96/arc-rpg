-- The web page follows the phone: it hears when a quest or the character changes, and row-level security decides whose rows it hears about.
alter publication supabase_realtime add table public.quests, public.characters;
