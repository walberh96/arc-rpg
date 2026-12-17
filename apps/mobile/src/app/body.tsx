// Body: the person's settings (name, units, height and weight, rest days, limits, gear) and the account
// that keeps the character. Limits, gear and rest days shape the days from tomorrow on.
import { type Gear, type Limit, type Units, cmToFtIn, ftInToCm, kgToLb, lbToKg } from '@arc-rpg/rules';
import type { User } from '@supabase/supabase-js';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Days, Field, GEAR, LIMITS, Pick, toggle } from '../components/form';
import { Btn, Panel, Tabs, type } from '../components/ui';
import { useGame } from '../lib/game';
import { Refused, supabase, type Today } from '../lib/supabase';
import { C } from '../lib/theme';

const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
const fixed = (n: number, d = 1) => String(Math.round(n * 10 ** d) / 10 ** d);

/** The form's text from what the server holds, in the person's units. */
function fieldsOf(t: Today, units: Units) {
  const [ft, inch] = t.heightCm ? cmToFtIn(t.heightCm) : [null, null];
  return {
    cm: t.heightCm ? fixed(t.heightCm, 0) : '', kg: t.weightKg ? fixed(t.weightKg) : '',
    ft: ft === null ? '' : String(ft), inch: inch === null ? '' : String(inch), lb: t.weightKg ? fixed(kgToLb(t.weightKg)) : '',
    units,
  };
}

export default function BodyScreen() {
  const { today, act } = useGame();
  const [name, setName] = useState(today?.name ?? '');
  const [body, setBody] = useState(() => (today ? fieldsOf(today, today.units) : null));
  const [limits, setLimits] = useState<Limit[]>(today?.character.limits ?? []);
  const [gear, setGear] = useState<Gear[]>(today?.character.gear ?? []);
  const [rest, setRest] = useState<number[]>(today?.character.restDays ?? [6]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!today || !body) return <Redirect href="/" />;

  const metric = body.units === 'metric';
  const heightCm = metric ? num(body.cm) : num(body.ft) === null ? null : ftInToCm(num(body.ft)!, num(body.inch) ?? 0);
  const weightKg = metric ? num(body.kg) : num(body.lb) === null ? null : lbToKg(num(body.lb)!);
  const bad = name.trim().length < 1 || [heightCm, weightKg].some(v => v !== null && !(v > 0 && v < 500));

  const save = async () => {
    setBusy(true); setNote('');
    try {
      await act({
        action: 'settings', name: name.trim(), units: body.units, limits, gear, restDays: rest,
        heightCm: heightCm && Math.round(heightCm), weightKg: weightKg && Math.round(weightKg * 10) / 10,
      });
      setNote('Saved. Limits, gear and rest days shape the quests from tomorrow.');
    } catch (e) { setNote(e instanceof Refused ? `The System refused: ${e.reason}` : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={type.h1}>Body</Text>

          <Account />

          <Text style={type.h2}>You</Text>
          <Field label="Name" value={name} onChange={setName} maxLength={24} />
          <View style={s.row}>
            <Pick on={!metric} onPress={() => setBody({ ...body, units: 'imperial' })} label="Imperial" sub="lb, ft, mi" />
            <Pick on={metric} onPress={() => setBody({ ...body, units: 'metric' })} label="Metric" sub="kg, cm, km" />
          </View>
          {metric ? (
            <View style={s.row}>
              <Field label="Height, cm" value={body.cm} onChange={cm => setBody({ ...body, cm })} numeric />
              <Field label="Weight, kg" value={body.kg} onChange={kg => setBody({ ...body, kg })} numeric />
            </View>
          ) : (
            <View style={s.row}>
              <Field label="Height, ft" value={body.ft} onChange={ft => setBody({ ...body, ft })} numeric />
              <Field label="in" value={body.inch} onChange={inch => setBody({ ...body, inch })} numeric />
              <Field label="Weight, lb" value={body.lb} onChange={lb => setBody({ ...body, lb })} numeric />
            </View>
          )}
          <Text style={type.muted}>Your weight sets how heavy a rank exam lift is.</Text>

          <Text style={type.h2}>Rest days</Text>
          <Days rest={rest} onChange={setRest} />

          <Text style={type.h2}>What you can't do</Text>
          {LIMITS.map(([id, l]) => <Pick key={id} on={limits.includes(id)} onPress={() => setLimits(toggle(limits, id))} label={l} />)}

          <Text style={type.h2}>Equipment you have</Text>
          {GEAR.map(([id, l]) => <Pick key={id} on={gear.includes(id)} onPress={() => setGear(toggle(gear, id))} label={l} />)}

          {note ? <Text style={type.body}>{note}</Text> : null}
          <Btn label={busy ? 'Saving…' : 'Save'} kind="primary" block disabled={busy || bad} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
      <Tabs on="body" />
    </SafeAreaView>
  );
}

/** The account: anonymous until an email is linked; with one, the character can be opened on another phone. */
function Account() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUser(data.user)); }, []);

  if (user?.email)
    return (
      <Panel style={s.account}>
        <Text style={type.h2}>Your character is kept</Text>
        <Text style={type.body}>It is linked to {user.email}. On another phone, choose "I already have one" and sign in with it.</Text>
      </Panel>
    );

  const link = async () => {
    setBusy(true); setNote('');
    const { data, error } = await supabase.auth.updateUser({ email: email.trim() });
    setBusy(false);
    if (error) return setNote(error.message);
    // Where confirmations are on, the email waits for its code; locally it is linked at once.
    if (data.user.email === email.trim()) setUser(data.user);
    else { setPending(true); setNote(`We sent a 6-digit code to ${email.trim()}.`); }
  };
  const confirm = async () => {
    setBusy(true); setNote('');
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email_change' });
    setBusy(false);
    if (error) return setNote(error.message);
    setUser(data.user);
  };

  return (
    <Panel style={s.account}>
      <Text style={type.h2}>Keep your character</Text>
      <Text style={type.body}>It lives on this phone only. Link an email to keep it, and to open it on another phone.</Text>
      {pending ? (
        <>
          <Field label="Code from the email" value={code} onChange={setCode} numeric maxLength={6} />
          <Btn label="Confirm" kind="primary" block disabled={busy || code.trim().length !== 6} onPress={confirm} />
        </>
      ) : (
        <>
          <Field label="Email" value={email} onChange={setEmail} placeholder="you@example.com" email />
          <Btn label="Link this email" kind="primary" block disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())} onPress={link} />
        </>
      )}
      {note ? <Text style={type.muted}>{note}</Text> : null}
    </Panel>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  account: { padding: 18, gap: 10 },
});
