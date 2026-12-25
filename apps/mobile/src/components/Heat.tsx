// Today's effort as light: a glow that rises from the foot of a screen and warms along the ramp, and the hot face a
// finished count turns into. Layers with a gradient each; only their opacity and height move, on the UI thread.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { HOT, THERMAL } from '../lib/theme';

const GLOW = [THERMAL[1], THERMAL[2], THERMAL[3], THERMAL[4]].map(([at, colour]) => [at, `radial-gradient(120% 78% at 50% 108%, ${colour}8c, ${colour}3a 46%, transparent 74%)`] as const);

function Layer({ heat, at, image }: { heat: SharedValue<number>; at: number; image: string }) {
  // Each colour is brightest at its own place on the ramp and gives way to the next.
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(heat.get(), [at - 0.27, at, at + 0.3], [0, 1, 0], Extrapolation.CLAMP) * interpolate(heat.get(), [0, 0.2, 1], [0.5, 0.75, 1]),
    transform: [{ scaleY: interpolate(heat.get(), [0, 1], [0.55, 1.15]) }],
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: image, transformOrigin: 'bottom' }, style]} />;
}

/** The light behind a screen: a share of heat from 0 to 1, and the hot face when it is ready. */
export function Heat({ share, hot = false }: { share: number; hot?: boolean }) {
  const heat = useSharedValue(share), face = useSharedValue(hot ? 1 : 0);
  useEffect(() => { heat.set(withTiming(share, { duration: 700, easing: Easing.out(Easing.quad) })); }, [heat, share]);
  useEffect(() => { face.set(withTiming(hot ? 1 : 0, { duration: hot ? 520 : 260 })); }, [face, hot]);
  const faceStyle = useAnimatedStyle(() => ({ opacity: face.get() }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {GLOW.map(([at, image]) => <Layer key={at} heat={heat} at={at} image={image} />)}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: HOT }, faceStyle]} />
    </View>
  );
}
