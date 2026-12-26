// How a workout is done, as a figure that moves: the body of the scan going between the poses of its how-to.
// Its paths are worked out on the UI thread, frame by frame; with reduced motion it stands in its first and last pose.
import { BOX, type Drawn, type Figure as Shape, draw, poseAt } from '@rankborn/rules/howto';
import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedProps, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { C } from '../lib/theme';

const APath = Animated.createAnimatedComponent(Path);
/** How wide and how strong. */
export const GLOW = [[11, 0.12], [6, 0.22]] as const;

function Part({ at, part, fill = 'none', stroke, width = 1.2, opacity = 1 }: { at: SharedValue<Drawn>; part: keyof Drawn; fill?: string; stroke: string; width?: number; opacity?: number }) {
  const props = useAnimatedProps(() => ({ d: at.get()[part] || 'M0 0' }));
  return <APath animatedProps={props} fill={fill} stroke={stroke} strokeWidth={width} strokeOpacity={opacity} strokeLinejoin="round" strokeLinecap="round" />;
}

export function Figure({ figure, height = 150, paused = false }: { figure: Shape; height?: number; paused?: boolean }) {
  const reduced = useReducedMotion(), clock = useSharedValue(0);
  const frames = useFrameCallback(f => { clock.set(clock.get() + (f.timeSincePreviousFrame ?? 0) / 1000); }, false);
  useEffect(() => { frames.setActive(!reduced && !paused); }, [frames, reduced, paused]);
  const live = useDerivedValue(() => draw(figure, poseAt(figure, clock.get())));
  if (!reduced || figure.poses.length === 1) return <Frame figure={figure} at={live} height={height} />;
  return (
    <View style={s.pair}>
      <Still figure={figure} pose={0} height={height * 0.72} />
      <Still figure={figure} pose={figure.round ? Math.floor(figure.poses.length / 2) : figure.poses.length - 1} height={height * 0.72} />
    </View>
  );
}

function Still({ figure, pose, height }: { figure: Shape; pose: number; height: number }) {
  const at = useDerivedValue(() => draw(figure, figure.poses[pose]));
  return <Frame figure={figure} at={at} height={height} />;
}

function Frame({ figure, at, height }: { figure: Shape; at: SharedValue<Drawn>; height: number }) {
  const id = 'f' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={{ alignSelf: 'center' }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={(height * BOX.w) / BOX.h} height={height} viewBox={`0 0 ${BOX.w} ${BOX.h}`}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={C.edge} stopOpacity="0" /><Stop offset="0.2" stopColor={C.edge} /><Stop offset="0.8" stopColor={C.edge} /><Stop offset="1" stopColor={C.edge} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {(figure.boxes ?? []).map(([x, y, w, h], i) => <Rect key={i} x={x} y={BOX.floor - y - h} width={w} height={h} fill={C.raise2} stroke={C.edge} strokeWidth={1.2} />)}
        <Rect x={0} y={BOX.floor} width={BOX.w} height={1.5} fill={`url(#${id})`} />
        {/* The glow is two wide strokes under the body: a shadow would be worked out again on every frame. */}
        {GLOW.flatMap(([width, opacity]) => (['body', 'near'] as const).map(part => <Part key={`${part}${width}`} at={at} part={part} stroke={C.t1} width={width} opacity={opacity} />))}
        <Part at={at} part="far" fill={C.figFar} stroke={C.figFarLine} />
        <Part at={at} part="body" fill={C.fig} stroke={C.ink} />
        <Part at={at} part="band" stroke={C.ink2} width={1.8} />
        <Part at={at} part="near" fill={C.fig} stroke={C.ink} />
        <Part at={at} part="held" fill={C.ink2} stroke={C.ink} />
        {(figure.dots ?? []).map(([x, y, r], i) => <Circle key={i} cx={x} cy={BOX.floor - y} r={r} fill="none" stroke={C.ink2} strokeWidth={2} />)}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({ pair: { flexDirection: 'row', justifyContent: 'center' } });
