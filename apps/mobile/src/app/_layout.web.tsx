// The web: one wide page that looks at the character and changes nothing (docs/concept.md, "The first release").
import '../../../../docs/design/rankborn.css';
import '../web/web.css';
import { ChakraPetch_700Bold } from '@expo-google-fonts/chakra-petch/700Bold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { useFonts } from 'expo-font';
import { Redirect, Slot, usePathname } from 'expo-router';

const FILES = { ChakraPetch_700Bold, InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold };

export default function WebLayout() {
  // Under the design system's names for the page, and under the app's for the body scan it shares with the phone.
  const [fonts, failed] = useFonts([
    { fontFamily: 'Chakra Petch', fontDefinitions: [{ path: ChakraPetch_700Bold, weight: 700 }] },
    { fontFamily: 'Instrument Sans', fontDefinitions: [{ path: InstrumentSans_400Regular, weight: 400 }, { path: InstrumentSans_500Medium, weight: 500 }, { path: InstrumentSans_600SemiBold, weight: 600 }] },
    ...Object.entries(FILES).map(([fontFamily, path]) => ({ fontFamily, fontDefinitions: [{ path }] })),
  ]);
  const path = usePathname();
  if (!fonts && !failed) return null;
  return path === '/' ? <Slot /> : <Redirect href="/" />; // the phone's screens have no place here
}
