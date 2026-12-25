// The account: anonymous until an email is linked; with one, the character opens on another phone. And the way to delete it all.
import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { feel } from '../lib/feel';
import { useGame } from '../lib/game';
import { call, sayAuth, sayError, supabase } from '../lib/supabase';
import { Field } from './form';
import { Hold } from './Hold';
import { Btn, Foot, Said, Text, type } from './ui';

/** The person signed in on this phone. Undefined while it is not known: without signal, once their pass has run out. */
export function useUser(): [User | undefined, (u: User) => void] {
  const [user, setUser] = useState<User>();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => { if (session) setUser(session.user); });
    return () => data.subscription.unsubscribe();
  }, []);
  return [user, setUser];
}

export function LinkEmail({ user, onLinked, onClose }: { user: User | undefined; onLinked: (u: User) => void; onClose: () => void }) {
  const { leave } = useGame();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const address = email.trim();
  const out = async () => {
    setBusy(true); setNote('');
    try { await leave(); } catch (e) { feel.stop(); setNote(sayError(e)); setBusy(false); }
  };

  if (user?.email)
    return (
      <>
        <Text style={type.h2} accessibilityRole="header">Your character is kept</Text>
        <Text style={type.body}>It is linked to {user.email}. On another phone, choose &quot;I already have one&quot; and open it with a code.</Text>
        <Foot>
          {note ? <Said style={type.alert}>{note}</Said> : null}
          <Btn label="Done" kind="primary" block onPress={onClose} />
          <Btn label="Sign out on this phone" kind="quiet" disabled={busy} onPress={out} />
        </Foot>
      </>
    );

  const link = async () => {
    setBusy(true); setNote('');
    const { data, error } = await supabase.auth.updateUser({ email: address });
    setBusy(false);
    if (error) return setNote(sayAuth(error));
    // Where confirmations are on, the email waits for its code; the local server links it at once.
    if (data.user.email === address) { feel.done(); onLinked(data.user); } else setSent(true);
  };
  const confirm = async (token: string) => {
    setBusy(true); setNote('');
    const { data, error } = await supabase.auth.verifyOtp({ email: address, token, type: 'email_change' });
    setBusy(false);
    if (error) return setNote(sayAuth(error));
    if (data.user) { feel.done(); onLinked(data.user); }
  };

  return (
    <>
      <Text style={type.h2} accessibilityRole="header">Keep your character</Text>
      <Text style={type.body}>{sent ? `Enter the 6-digit code we sent to ${address}.` : 'It opens on this phone only. Link an email, and it opens on any other with a code. The email is used for nothing else.'}</Text>
      {sent ? <Field key="code" label="Code" value={code} onChange={v => { setCode(v); if (v.length === 6) confirm(v); }} kind="code" autoFocus /> : <Field key="email" label="Email" value={email} onChange={setEmail} placeholder="you@example.com" kind="email" />}
      <Foot>
        {note ? <Said style={type.alert}>{note}</Said> : null}
        {sent
          ? <Btn label="Confirm" kind="primary" block disabled={busy || code.length !== 6} onPress={() => confirm(code)} />
          : <Btn label="Link this email" kind="primary" block disabled={busy || !/^\S+@\S+\.\S+$/.test(address)} onPress={link} />}
        {sent
          ? <Btn label="Use another email" kind="quiet" disabled={busy} onPress={() => { setSent(false); setCode(''); setNote(''); }} />
          : <Btn label="Not now" kind="quiet" onPress={onClose} />}
      </Foot>
    </>
  );
}

export function Delete({ name, onClose }: { name: string; onClose: () => void }) {
  const { leave } = useGame();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const erase = async () => {
    setBusy(true); setNote('');
    try { await call('delete-account'); await leave(true); } catch (e) { feel.stop(); setNote(sayError(e)); setBusy(false); }
  };
  return (
    <>
      <Text style={type.h2} accessibilityRole="header">Delete {name}?</Text>
      <Text style={type.body}>The character, its stats, every quest, the log, your weight and the account are erased from the server. It can&apos;t be undone.</Text>
      <Foot>
        {note ? <Said style={type.alert}>{note}</Said> : null}
        <Hold label={busy ? 'Deleting…' : 'Hold to delete everything'} disabled={busy} onDone={erase} cold />
        <Btn label="Keep my character" kind="quiet" onPress={onClose} />
      </Foot>
    </>
  );
}
