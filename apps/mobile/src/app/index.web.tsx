import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sheet } from '../web/Sheet';
import { Welcome } from '../web/Welcome';

export default function Web() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    // Says first what the browser keeps, and then every change to it.
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return null;
  return session ? <Sheet key={session.user.id} userId={session.user.id} email={session.user.email ?? ''} /> : <Welcome />;
}
