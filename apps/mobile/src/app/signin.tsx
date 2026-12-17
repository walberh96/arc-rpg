// "I already have one": open a character linked to an email, on this phone, with a 6-digit code.
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Field } from '../components/form';
import { Btn, type } from '../components/ui';
import { useGame } from '../lib/game';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';

export default function SignIn() {
  const { load } = useGame();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const send = async () => {
    setBusy(true); setNote('');
    // Only an email already linked to a character signs in; no new person is made here.
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    setBusy(false);
    if (error) return setNote(error.message === 'Signups not allowed for otp' ? 'No character is linked to that email.' : error.message);
    setSent(true);
  };
  const verify = async () => {
    setBusy(true); setNote('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) { setBusy(false); return setNote(error.message); }
    await load();
    router.replace('/');
  };

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={type.h1}>Open your character</Text>
          <Text style={type.lead}>{sent ? `Enter the 6-digit code we sent to ${email.trim()}.` : 'Enter the email you linked in Body.'}</Text>
          {sent
            ? <Field label="Code" value={code} onChange={setCode} numeric maxLength={6} />
            : <Field label="Email" value={email} onChange={setEmail} placeholder="you@example.com" email />}
          {note ? <Text style={[type.body, { color: C.t5 }]}>{note}</Text> : null}
        </ScrollView>
        <View style={s.foot}>
          {sent
            ? <Btn label="Open it" kind="primary" block disabled={busy || code.trim().length !== 6} onPress={verify} />
            : <Btn label="Send the code" kind="primary" block disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())} onPress={send} />}
          <Btn kind="quiet" label="Back" onPress={() => (sent ? setSent(false) : router.back())} />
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
