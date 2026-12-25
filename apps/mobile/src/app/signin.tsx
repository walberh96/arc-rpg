// "I already have one": open a character linked to an email, on this phone, with a 6-digit code.
import { router } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { Field } from '../components/form';
import { Btn, Head, SafeAreaView, Said, Text, type } from '../components/ui';
import { useGame } from '../lib/game';
import { C } from '../lib/theme';
import { useCode } from '../lib/useCode';

export default function SignIn() {
  const { load } = useGame();
  const { email, setEmail, address, okEmail, code, type: typeCode, sent, busy, note, send, verify, again } = useCode(async () => {
    const left = await load(); // with a character, the layout opens Today
    if (left === 'new') router.replace('/create');
    else if (left === 'error') router.dismissTo('/'); // signed in, and the day didn't come: the way in says why, and tries again
  });

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <Head title="Open your character" onBack={() => (sent ? again() : router.dismissTo('/'))} />
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={type.lead}>{sent ? `Enter the 6-digit code we sent to ${address}.` : 'Enter the email you linked in Body. We send it a code.'}</Text>
          {sent
            ? <Field key="code" label="Code" value={code} onChange={typeCode} kind="code" autoFocus />
            : <Field key="email" label="Email" value={email} onChange={setEmail} placeholder="you@example.com" kind="email" autoFocus onSubmit={() => okEmail && send()} />}
          {note ? <Said style={type.alert}>{note}</Said> : null}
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
