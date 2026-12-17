// The person's character and today's quests, as the server last sent them, shared by every screen.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { call, ensureSignedIn, Refused, supabase, type Today } from './supabase';

type Game = {
  /** null once loaded means there is no character yet. */
  today: Today | null;
  status: 'loading' | 'ready' | 'error';
  error: string;
  load: () => Promise<void>;
  set: (t: Today) => void;
  /** One of supabase/functions/act's actions; the answer replaces today. */
  act: (body: { action: string } & Record<string, unknown>) => Promise<Today>;
};

const Ctx = createContext<Game | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [today, set] = useState<Today | null>(null);
  const [status, setStatus] = useState<Game['status']>('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      await ensureSignedIn();
      set(await call<Today>('today').catch(async e => {
        // The stored person no longer exists (the database was reset): start again as a new one.
        if (!(e instanceof Refused && e.reason === 'not-signed-in')) throw e;
        await supabase.auth.signOut({ scope: 'local' });
        await ensureSignedIn();
        return call<Today>('today');
      }));
      setStatus('ready');
    } catch (e) {
      if (e instanceof Refused && e.reason === 'no-character') {
        set(null);
        setStatus('ready');
      } else {
        setError(e instanceof Error ? e.message : String(e));
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = useCallback(async (body: { action: string } & Record<string, unknown>) => {
    const next = await call<Today>('act', body);
    set(next);
    return next;
  }, []);

  return <Ctx.Provider value={{ today, status, error, load, set, act }}>{children}</Ctx.Provider>;
}

export function useGame(): Game {
  const g = useContext(Ctx);
  if (!g) throw new Error('useGame outside GameProvider');
  return g;
}
