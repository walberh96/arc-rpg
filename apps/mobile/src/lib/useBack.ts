import { useEffect, useEffectEvent } from 'react';
import { BackHandler } from 'react-native';

/** Android's Back, for a screen whose way out is not just the screen before it. */
export function useBack(onBack: () => void): void {
  const back = useEffectEvent(onBack);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, []);
}
