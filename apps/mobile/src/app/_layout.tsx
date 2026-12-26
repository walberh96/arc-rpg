import { ChakraPetch_700Bold } from '@expo-google-fonts/chakra-petch/700Bold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { useFonts } from 'expo-font';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Btn, Text, type } from '../components/ui';
import { GameProvider, reopen, useGame } from '../lib/game';
import { useNoticeTaps } from '../lib/outside';
import { write } from '../lib/store';
import { C } from '../lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const [fonts, failed] = useFonts({ ChakraPetch_700Bold, InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold });
  if (!fonts && !failed) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.surface }}>
      <GameProvider><Screens /></GameProvider>
    </GestureHandlerRootView>
  );
}

function Screens() {
  const { status } = useGame();
  const ready = status === 'ready';
  useNoticeTaps(ready);
  // The splash stays until there is something to show, and never longer than a moment: then the way in says it is loading.
  useEffect(() => {
    const t = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), status === 'loading' ? 1500 : 0);
    return () => clearTimeout(t);
  }, [status]);
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.surface } }}>
        <Stack.Protected guard={!ready}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="create" options={{ gestureEnabled: false }} />
          <Stack.Screen name="signin" />
        </Stack.Protected>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="quest/[id]" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="history" />
          <Stack.Screen name="log" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

let broke = 0;
/** A screen that broke says so, and can be tried again: what was counted is on the phone and on the server. If it breaks
 *  twice, the day this phone kept may be what breaks it, and the next try asks the server for it. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => { SplashScreen.hideAsync().catch(() => {}); }, []);
  return (
    <View style={s.broken}>
      <Text style={type.h1}>Something broke</Text>
      <Text style={type.lead}>Nothing you confirmed is lost.</Text>
      <Text style={type.muted}>{error.message}</Text>
      <Btn label="Try again" kind="primary" block onPress={() => { if (broke++) write('today', null); reopen(); retry(); }} />
    </View>
  );
}

const s = StyleSheet.create({ broken: { flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: C.surface } });
