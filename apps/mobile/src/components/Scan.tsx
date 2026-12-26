// The body scan: the character in outline, each zone lit by its stat. Drawn from the figure in
// docs/design/phone-mockup.html. Head: Resolve. Chest and arms: Strength. Abdomen: Core. Hips and
// legs: Agility. The heart: Stamina. A line passes over it once, and each zone lights as it goes by.
import { type Character, type Stat, benchmark, bodyAt, inBody, isMeasured } from '@rankborn/rules';
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, type SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { C, F, STAT_NAME } from '../lib/theme';
import { nameOf } from '../lib/words';
import { GLOW } from './Figure';
import { Num, Text } from './ui';

// Straight strokes on a 220 x 440 grid; the right side is the left one mirrored.
const FIG = {
  arm: 'M60 98 46 110 40 162 55 166 65 130Z M40 166 55 170 51 220 36 216Z M36 220 51 224 49 242 34 238Z',
  leg: 'M74 234 107 246 103 320 81 320 70 272Z M81 324 103 324 99 398 83 398Z M83 402 99 402 106 420 72 420Z',
  head: 'M96 30 124 30 129 46 123 62 110 71 97 62 91 46Z',
  hair: 'M88 46 84 30 92 31 88 15 100 22 105 5 114 18 125 8 126 22 139 20 132 34 136 47 128 38 121 41 113 32 104 40 96 33Z',
  neck: 'M101 69 119 69 122 82 98 82Z',
  chest: 'M98 82 122 82 152 90 160 106 151 134 110 142 69 134 60 106 68 90Z',
  abs: 'M71 137 110 145 149 137 143 178 139 208 81 208 77 178Z',
  hips: 'M81 210 139 210 146 230 110 243 74 230Z',
  heart: 'M124 103 132 112 124 121 116 112Z',
  lines: 'M110 96V142M98 82 110 96 122 82M110 145V208M86 163H134M84 185H136M88 300 98 304M132 300 122 304',
};
const MIRROR = 'translate(220, 0) scale(-1, 1)';
/** Which zones a stat lights, how far down the body the first of them is, and in what colour. */
const ZONES: { stat: Stat; at: number; paths: [string, boolean?][]; colour: string; most: number }[] = [
  { stat: 'agi', at: 0.48, paths: [[FIG.leg], [FIG.leg, true], [FIG.hips]], colour: C.t1, most: 0.78 },
  { stat: 'str', at: 0.2, paths: [[FIG.arm], [FIG.arm, true], [FIG.chest]], colour: C.t1, most: 0.78 },
  { stat: 'cor', at: 0.32, paths: [[FIG.abs]], colour: C.t1, most: 0.78 },
  { stat: 'res', at: 0.02, paths: [[FIG.neck], [FIG.head], [FIG.hair]], colour: C.t1, most: 0.78 },
  { stat: 'sta', at: 0.24, paths: [[FIG.heart]], colour: C.t5, most: 1 },
];

// Each label's line runs to the zone it names: [side, stat, top, x where the line ends], on a 350 x 360 box.
const CALLS: ['l' | 'r', Stat, number, number][] = [['l', 'res', 28, 157], ['l', 'str', 100, 118], ['l', 'agi', 212, 140], ['r', 'sta', 84, 195], ['r', 'cor', 160, 198]];
const SWEEP_MS = 1500;

/** The points placed on a stat, beside its number and never in it: "+9", or nothing. */
export const Placed = ({ c, id }: { c: Character; id: Stat }) => (c.placed[id] ? <Text style={s.placed} maxFontSizeMultiplier={1.2} accessibilityLabel={`${c.placed[id]} points placed`}>+{c.placed[id]}</Text> : null);

const APath = Animated.createAnimatedComponent(Path);
function Zone({ d, mirror, lit, at, sweep, colour }: { d: string; mirror?: boolean; lit: number; at: number; sweep: SharedValue<number>; colour: string }) {
  const light = useSharedValue(lit);
  useEffect(() => { light.set(withTiming(lit, { duration: 700 })); }, [light, lit]);
  const props = useAnimatedProps(() => ({ fillOpacity: light.get() * interpolate(sweep.get(), [at, at + 0.14], [0, 1], Extrapolation.CLAMP) }));
  return <APath animatedProps={props} d={d} fill={colour} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" transform={mirror ? MIRROR : undefined} />;
}

/** The mockup's 350 x 360 box, scaled down on a phone narrower than it and its margins, and up to `most` on a wide screen.
 *  `reveal` counts the stats up from zero. */
export function Scan({ c, reveal, most = 1 }: { c: Character; reveal?: boolean; most?: number }) {
  const k = Math.min(most, (useWindowDimensions().width - 40) / 350), wait = reveal ? 500 : 150;
  const sweep = useSharedValue(0);
  useEffect(() => { sweep.set(withDelay(wait, withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.sin) }))); }, [sweep, wait]);
  const line = useAnimatedStyle(() => ({ opacity: interpolate(sweep.get(), [0, 0.04, 0.92, 1], [0, 1, 1, 0]), transform: [{ translateY: sweep.get() * 356 }] }));

  // A zone's light grows with its stat and is full at the S bar (18); the square root keeps low stats visible.
  const lit = (id: Stat) => Math.min(1, Math.sqrt(c.stats[id] / 18));
  const means = (id: Stat) => {
    if (id === 'res') return 'days you clear';
    if (!isMeasured(c, id)) return c.tests[id] ? 'to measure again' : 'not measured';
    const workout = benchmark(id, c).id, n = inBody(id, workout, bodyAt(c, id)), what = nameOf(workout).toLowerCase();
    return id === 'sta' ? `${n} min ${what}` : `${n} ${what}${id === 'agi' ? ' a min' : ''}`;
  };

  return (
    <View style={{ width: 350 * k, height: 360 * k, alignSelf: 'center' }}>
      <View style={[s.box, { transform: [{ scale: k }], transformOrigin: 'top left' }]} accessible accessibilityRole="image"
        accessibilityLabel={`Your character. ${CALLS.map(([, id]) => `${STAT_NAME[id]} ${c.stats[id]}${c.placed[id] ? ` and ${c.placed[id]} placed` : ''}, ${means(id)}`).join('. ')}.`}>
        <View style={s.fig}>
          <Svg width={180} height={360} viewBox="0 0 220 440">
            {GLOW.map(([width, opacity]) => ZONES.filter(z => z.stat !== 'sta').flatMap(z => z.paths.map(([d, mirror], i) => (
              <Path key={`${z.stat}${i}`} d={d} fill="none" stroke={C.t1} strokeWidth={width * 1.5} strokeOpacity={opacity} strokeLinejoin="round" transform={mirror ? MIRROR : undefined} />
            ))))}
            {ZONES.map(z => (
              <G key={z.stat}>
                {z.stat === 'sta' && <Path d={FIG.lines} fill="none" stroke={C.edge} strokeWidth={1.4} strokeLinecap="round" />}
                {z.paths.map(([d, mirror], i) => <Zone key={i} d={d} mirror={mirror} lit={lit(z.stat) * z.most} at={z.at} sweep={sweep} colour={z.colour} />)}
              </G>
            ))}
          </Svg>
          <Animated.View style={[s.sweep, line]} />
        </View>
        <Svg style={StyleSheet.absoluteFill} width={350} height={360}>
          {CALLS.map(([side, id, top, x]) => (
            <G key={id}>
              <Path d={`M${side === 'l' ? 86 : 272} ${top + 8}H${x}`} fill="none" stroke={C.ink2} strokeWidth={1.5} />
              <Circle cx={x} cy={top + 8} r={3} fill={C.ink} />
            </G>
          ))}
        </Svg>
        {CALLS.map(([side, id, top]) => (
          <View key={id} style={[s.call, { top }, side === 'l' ? { left: 0 } : { right: 0, alignItems: 'flex-end' }]}>
            <Text style={s.callName} maxFontSizeMultiplier={1.1}>{STAT_NAME[id].toUpperCase()}</Text>
            <View style={s.number}>
              <Num style={s.callVal} maxFontSizeMultiplier={1.1} value={c.stats[id]} from={reveal ? 0 : undefined} delay={wait + (ZONES.find(z => z.stat === id)!.at + 0.1) * SWEEP_MS} />
              <Placed c={c} id={id} />
            </View>
            <Text style={[s.callMeans, side === 'r' && { textAlign: 'right' }]} maxFontSizeMultiplier={1.1}>{means(id)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { width: 350, height: 360 },
  fig: { position: 'absolute', left: 85, top: 0 },
  sweep: { position: 'absolute', left: -6, right: -6, top: 0, height: 3, backgroundImage: `linear-gradient(90deg, transparent, ${C.ink} 30%, ${C.ink} 70%, transparent)` },
  call: { position: 'absolute', width: 100, gap: 1 },
  callName: { fontFamily: F.semi, fontSize: 13, letterSpacing: 1, color: C.ink },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  placed: { fontFamily: F.semi, fontSize: 14, color: C.ink2, fontVariant: ['tabular-nums'] },
  callVal: { fontFamily: F.display, fontSize: 26, lineHeight: 28, color: C.ink, fontVariant: ['tabular-nums'] },
  callMeans: { fontFamily: F.body, fontSize: 13, lineHeight: 16, color: C.ink2 },
});
