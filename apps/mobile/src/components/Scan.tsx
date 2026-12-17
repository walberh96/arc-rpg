// The body scan: the character in outline, each zone lit by its stat. Drawn from the figure in
// docs/design/phone-mockup.html. Head: Resolve. Chest and arms: Strength. Abdomen: Core. Hips and
// legs: Agility. The heart: Stamina, the one warm point.
import { type Character, type Stat, fromScale } from '@arc-rpg/rules';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { C, F, STAT_NAME } from '../lib/theme';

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

// Each label's line runs to the zone it names: [side, stat, top, x where the line ends], on a 350 x 360 box.
const CALLS: ['l' | 'r', Stat, number, number][] = [['l', 'res', 28, 157], ['l', 'str', 100, 118], ['l', 'agi', 212, 140], ['r', 'sta', 84, 195], ['r', 'cor', 160, 198]];
const SHORT: Record<Stat, (n: number) => string> = { str: n => `${n} push-ups`, cor: n => `${n} sit-ups`, agi: n => `${n} squats a min`, sta: n => `${n} min run`, res: () => 'days you clear' };

export const shown = (c: Character, id: Stat) => c.stats[id] + c.placed[id];

/** The mockup's 350 x 360 box, scaled down on a phone narrower than it and its margins. */
export function Scan({ c }: { c: Character }) {
  const k = Math.min(1, (useWindowDimensions().width - 40) / 350);
  // A zone's light grows with its stat and is full at the S bar (18); the square root keeps low stats visible.
  const lit = (id: Stat) => Math.min(1, Math.sqrt(shown(c, id) / 18));
  const zone = (d: string, id: Stat, mirror = false) => (
    <Path d={d} fill={`rgba(63,123,255,${(lit(id) * 0.78).toFixed(3)})`} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" transform={mirror ? MIRROR : undefined} />
  );
  const means = (id: Stat) => (id === 'res' || c.measured[id] ? SHORT[id](id === 'res' ? 0 : fromScale(id, c.stats[id])) : 'not measured');

  return (
    <View style={{ width: 350 * k, height: 360 * k, alignSelf: 'center' }}>
    <View style={[s.box, { transform: [{ scale: k }], transformOrigin: 'top left' }]} accessible accessibilityLabel={`Your character. ${CALLS.map(([, id]) => `${STAT_NAME[id]} ${shown(c, id)}`).join(', ')}.`}>
      <View style={s.fig}>
        <Svg width={180} height={360} viewBox="0 0 220 440">
          {zone(FIG.leg, 'agi')}{zone(FIG.leg, 'agi', true)}{zone(FIG.hips, 'agi')}
          {zone(FIG.arm, 'str')}{zone(FIG.arm, 'str', true)}{zone(FIG.abs, 'cor')}{zone(FIG.chest, 'str')}
          {zone(FIG.neck, 'res')}{zone(FIG.head, 'res')}{zone(FIG.hair, 'res')}
          <Path d={FIG.lines} fill="none" stroke={C.edge} strokeWidth={1.4} strokeLinecap="round" />
          <Path d={FIG.heart} fill={`rgba(255,176,46,${lit('sta').toFixed(3)})`} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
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
          <Text style={s.callName}>{STAT_NAME[id].toUpperCase()}</Text>
          <Text style={s.callVal}>{shown(c, id)}</Text>
          <Text style={[s.callMeans, side === 'r' && { textAlign: 'right' }]}>{means(id)}</Text>
        </View>
      ))}
    </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { width: 350, height: 360 },
  // The glow of the outline, in the interface's blue.
  fig: { position: 'absolute', left: 85, top: 0, shadowColor: C.t1, shadowOpacity: 0.8, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  call: { position: 'absolute', width: 100, gap: 1 },
  callName: { fontFamily: F.semi, fontSize: 13, letterSpacing: 1, color: C.ink },
  callVal: { fontFamily: F.display, fontSize: 26, lineHeight: 28, color: C.ink, fontVariant: ['tabular-nums'] },
  callMeans: { fontFamily: F.body, fontSize: 13, lineHeight: 16, color: C.ink2 },
});
