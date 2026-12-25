// Opening a character linked to an email, with a 6-digit code: the phone's way in and the web's.
import { useState } from 'react';
import { sayAuth, supabase } from './supabase';

export function useCode(onOpen?: () => Promise<void>) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const address = email.trim();

  const send = async () => {
    setBusy(true); setNote('');
    // Only an email already linked to a character signs in; no new person is made here.
    const { error } = await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: false } });
    setBusy(false);
    if (error) return setNote(sayAuth(error));
    setSent(true);
  };
  const verify = async (token: string) => {
    setBusy(true); setNote('');
    const { error } = await supabase.auth.verifyOtp({ email: address, token, type: 'email' });
    if (error) { setBusy(false); return setNote(sayAuth(error)); }
    await onOpen?.();
    setBusy(false);
  };
  /** The sixth digit sends it. */
  const type = (t: string) => { setCode(t); if (t.length === 6) verify(t); };
  const again = () => { setSent(false); setCode(''); setNote(''); };

  return { email, setEmail, address, okEmail: /^\S+@\S+\.\S+$/.test(address), code, type, sent, busy, note, send, verify, again };
}
