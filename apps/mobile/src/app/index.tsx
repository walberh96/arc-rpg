// The way in, for a phone with no character on it yet: the welcome, or why it can't be opened.
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Mark, Text, type } from '../components/ui';
import { useGame } from '../lib/game';
import { C, F } from '../lib/theme';

export default function Start() {
  const { status, error, signedOut, load } = useGame();

  if (status === 'error')
    return (
      <SafeAreaView style={[s.screen, { justifyContent: 'center' }]}>
        <Text style={type.h1}>The System can&apos;t be reached</Text>
        <Text style={type.lead}>{error}</Text>
        <Btn label="Try again" kind="primary" block onPress={load} />
      </SafeAreaView>
    );
  if (status !== 'new') return <View style={s.center}><ActivityIndicator color={C.ink} accessibilityLabel="Loading" /></View>;

  return (
    <SafeAreaView style={s.screen}>
      <Animated.View style={s.mark} entering={FadeIn.duration(600)}>
        <View style={{ marginLeft: -18 }}><Mark /></View>{/* its drawing starts that far inside its box */}
        <Text style={s.word}>ARC <Text style={{ color: C.ink2 }}>RPG</Text></Text>
      </Animated.View>
      <Animated.View style={{ gap: 16 }} entering={FadeInDown.delay(180).duration(500)}>
        <Text style={type.h1} accessibilityRole="header">You are the player character.</Text>
        <Text style={type.lead}>{signedOut ? 'This phone was signed out. Open your character again with the email you linked.' : 'The System issues the quest. You do it and confirm it. Your numbers go up.'}</Text>
      </Animated.View>
      <Animated.View style={s.foot} entering={FadeIn.delay(420)}>
        {signedOut && <Btn label="Open my character" kind="primary" block onPress={() => router.push('/signin')} />}
        <Btn label={signedOut ? 'Create a new one' : 'Create your character'} kind={signedOut ? 'quiet' : 'primary'} block onPress={() => router.push('/create')} />
        {!signedOut && <Btn label="I already have one" kind="quiet" onPress={() => router.push('/signin')} />}
      </Animated.View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  screen: { flex: 1, justifyContent: 'flex-end', gap: 16, padding: 24, backgroundColor: C.surface },
  mark: { gap: 16, marginBottom: 8 },
  word: { fontFamily: F.display, fontSize: 28, letterSpacing: 0.6, color: C.ink },
  foot: { marginTop: 24, marginBottom: 8, gap: 8 },
});
