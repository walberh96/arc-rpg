import { ChakraPetch_700Bold } from '@expo-google-fonts/chakra-petch';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GameProvider } from '../lib/game';
import { C } from '../lib/theme';

export default function Layout() {
  const [fonts] = useFonts({ ChakraPetch_700Bold, InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold });
  if (!fonts) return null;
  return (
    <GameProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.surface } }}>
        {/* The two sections swap in place, like tabs. */}
        <Stack.Screen name="today" options={{ animation: 'none' }} />
        <Stack.Screen name="character" options={{ animation: 'none' }} />
        <Stack.Screen name="body" options={{ animation: 'none' }} />
        <Stack.Screen name="quest/[id]" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
      </Stack>
    </GameProvider>
  );
}
