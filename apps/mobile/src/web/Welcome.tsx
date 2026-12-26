// The way in: a character linked to an email opens here with a code. It is made and played on the phone.
import type { FormEvent } from 'react';
import { STACKED } from '../components/brand';
import { Brand } from '../components/ui';
import { useCode } from '../lib/useCode';

export function Welcome() {
  const { email, setEmail, address, okEmail, code, type, sent, busy, note, send, verify, again } = useCode();
  const submit = (e: FormEvent) => { e.preventDefault(); if (sent) verify(code); else send(); };
  return (
    <main className="way-in">
      <div className="name"><Brand art={STACKED} height={210} /></div>
      <h1>Your character, on a wide screen.</h1>
      <p className="lead">It is made and played on the phone. Here you look at it: the sheet, your year, everything you have done and the System log.</p>
      <form onSubmit={submit}>
        {sent
          ? <label className="field">The 6-digit code we sent to {address}
              <input key="code" value={code} onChange={e => type(e.target.value.replace(/\D/g, ''))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required /></label>
          : <label className="field">The email you linked in the app
              <input key="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>}
        <p className="alert" role="status">{note}</p>
        <button className="btn primary block" disabled={busy || (sent ? code.length !== 6 : !okEmail)}>{sent ? 'Open it' : 'Send me a code'}</button>
        {sent && <button type="button" className="btn quiet" onClick={again} disabled={busy}>Use another email</button>}
      </form>
      <p className="muted">No email linked yet? On the phone: Body, then Keep my character.</p>
    </main>
  );
}
