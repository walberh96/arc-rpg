// "I already have one": open a character linked to an email, on this phone, with a 6-digit code.
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Field } from '../components/form';
import { Btn, Head, Text, type } from '../components/ui';
import { useGame } from '../lib/game';
import { read } from '../lib/store';
import { sayAuth, supabase } from '../lib/supabase';
import { C } from '../lib/theme';

export default function SignIn() {
  const { load } = useGame();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const okEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  const send = async () => {
    setBusy(true); setNote('');
    // Only an email already linked to a character signs in; no new person is made here.
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    setBusy(false);
    if (error) return setNote(sayAuth(error));
    setSent(true);
  };
  const verify = async (token: string) => {
    setBusy(true); setNote('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    if (error) { setBusy(false); return setNote(sayAuth(error)); }
    await load(); // with a character, the layout opens Today
    setBusy(false);
    if (!read('today')) router.replace('/create');
  };

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <Head title="Open your character" onBack={() => (sent ? setSent(false) : router.dismissTo('/'))} />
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={type.lead}>{sent ? `Enter the 6-digit code we sent to ${email.trim()}.` : 'Enter the email you linked in Body. We send it a code.'}</Text>
          {sent
            ? <Field key="code" label="Code" value={code} onChange={v => { setCode(v); if (v.length === 6) verify(v); }} kind="code" autoFocus />
            : <Field key="email" label="Email" value={email} onChange={setEmail} placeholder="you@example.com" kind="email" autoFocus onSubmit={() => okEmail && send()} />}
          {note ? <Text style={type.alert} accessibilityLiveRegion="polite">{note}</Text> : null}
        </ScrollView>
        <View style={s.foot}>
          {sent
            ? <Btn label="Open it" kind="primary" block disabled={busy || code.length !== 6} onPress={() => verify(code)} />
            : <Btn label="Send the code" kind="primary" block disabled={busy || !okEmail} onPress={send} />}
          {sent && <Btn label="Send another code" kind="quiet" disabled={busy} onPress={send} />}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 24, gap: 16 },
  foot: { paddingHorizontal: 24, paddingBottom: 12, gap: 4 },
});
