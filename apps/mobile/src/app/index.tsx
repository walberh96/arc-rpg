// The way in, for a phone with no character on it yet: the welcome, or why it can't be opened.
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { STACKED } from '../components/brand';
import { Brand, Btn, SafeAreaView, Text, type } from '../components/ui';
import { useGame } from '../lib/game';
import { C } from '../lib/theme';

export default function Start() {
  const { status, error, signedOut, load } = useGame();
  const { width } = useWindowDimensions();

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
        <Brand art={STACKED} height={Math.min(260, (width - 48) / STACKED.ratio)} />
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
  mark: { alignItems: 'center', marginBottom: 24 },
  foot: { marginTop: 24, marginBottom: 8, gap: 8 },
});
