// Hold to confirm: the button fills while it is held, the hand feels it grow, and letting go early takes it back.
// With a screen reader one double tap confirms: a hold is not something it can ask for.
import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../lib/feel';
import { C, F, RAMP } from '../lib/theme';
import { Text, useSize } from './ui';

const HOLD_MS = 850;

export function Hold({ label, onDone, disabled, hot, cold }: {
  label: string; onDone: () => void; disabled?: boolean; hot?: boolean;
  /** Not an effort (deleting): it fills with the interface's blue, never the ramp. */
  cold?: boolean;
}) {
  const [{ w }, onLayout] = useSize();
  const fill = useSharedValue(0);
  const beat = useRef<ReturnType<typeof setInterval>>(undefined);
  const still = () => clearInterval(beat.current);
  useEffect(() => still, []);

  const finish = () => { still(); if (disabled) return; feel.done(); onDone(); }; // a screen reader asks even while it is disabled
  const start = () => {
    let n = 0;
    feel.hold(0);
    beat.current = setInterval(() => feel.hold(++n), HOLD_MS / 9);
    // Its length is the length of the hold, so it runs whatever the motion setting is.
    fill.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, done => {
      if (done) { fill.set(withTiming(0, { duration: 240 })); scheduleOnRN(finish); }
    }));
  };
  const release = () => { still(); cancelAnimation(fill); fill.set(withTiming(0, { duration: 200 })); };

  // A window that opens to the right over a second face of the button: the label changes colour where the fill passes.
  const opened = useAnimatedStyle(() => ({ transform: [{ translateX: (fill.get() - 1) * w }] }));
  const inside = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - fill.get()) * w }] }));
  return (
    <Pressable style={[s.btn, { backgroundColor: hot ? C.ember : C.ink }, disabled && { opacity: 0.45 }]} onLayout={onLayout} disabled={disabled} onPressIn={start} onPressOut={release}
      onAccessibilityTap={finish} {...(Platform.OS === 'android' && { accessibilityActions: [{ name: 'activate' }], onAccessibilityAction: finish })} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}>
      <Text style={[s.text, { color: hot ? C.t6 : C.void }]}>{label.toUpperCase()}</Text>
      <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, opened]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[StyleSheet.absoluteFill, s.face, hot ? { backgroundColor: C.t6 } : cold ? { backgroundColor: C.edge } : { backgroundImage: RAMP }, inside]}>
          <Text style={[s.text, { color: cold ? C.ink : C.ember }]}>{label.toUpperCase()}</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 60, borderRadius: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 16 },
  face: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  text: { fontFamily: F.semi, fontSize: 15, letterSpacing: 1.2, textAlign: 'center' },
});
