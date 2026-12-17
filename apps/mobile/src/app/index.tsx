// The way in: signs in, asks the server for today, and opens Today or the welcome.
import { Redirect, router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Mark, type } from '../components/ui';
import { useGame } from '../lib/game';
import { C, F } from '../lib/theme';

export default function Start() {
  const { today, status, error, load } = useGame();

  if (status === 'loading') return <View style={s.center}><ActivityIndicator color={C.ink} /></View>;
  if (status === 'error')
    return (
      <SafeAreaView style={[s.screen, { justifyContent: 'center' }]}>
        <Text style={type.h2}>The System can't be reached</Text>
        <Text style={type.lead}>{error}</Text>
        <Btn label="Try again" kind="primary" block onPress={load} />
      </SafeAreaView>
    );
  if (today) return <Redirect href="/today" />;

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.mark}>
        <Mark />
        <Text style={s.word}>ARC <Text style={{ color: C.ink2 }}>RPG</Text></Text>
      </View>
      <Text style={type.h1}>You are the player character.</Text>
      <Text style={type.lead}>The System issues the quest. You do it and confirm it. Your numbers go up.</Text>
      <View style={s.foot}>
        <Btn label="Create your character" kind="primary" block onPress={() => router.push('/create')} />
        <Btn label="I already have one" kind="quiet" onPress={() => router.push('/signin')} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  screen: { flex: 1, justifyContent: 'flex-end', gap: 16, padding: 24, backgroundColor: C.surface },
  mark: { gap: 16, marginBottom: 8 },
  word: { fontFamily: F.display, fontSize: 28, letterSpacing: 0.6, color: C.ink },
  foot: { marginTop: 24, marginBottom: 8, gap: 4 },
});
