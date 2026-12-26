// The body weight: the last one, and twelve weeks of it as a line that is read with a finger.
import { type Units, addDays, dayNumber, formatWeight, kgToLb } from '@rankborn/rules';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { readWeights, type Today, type Weight as Entry } from '../lib/supabase';
import { C, F } from '../lib/theme';
import { shortDay } from '../lib/words';
import { Btn, Panel, Text, useSize, type } from './ui';

const WEEKS = 12, HEIGHT = 132, PAD = 8;

/** Without `onLog` it only shows. */
export function WeightCard({ today, onLog }: { today: Today; onLog?: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [at, setAt] = useState<number | null>(null); // the entry under the finger
  // The server's answer to anything that changes a weight is a new today.
  useEffect(() => { readWeights(addDays(today.day, -WEEKS * 7)).then(setEntries, () => {}); }, [today]);

  const { units, weightKg } = today, last = entries.at(-1), shown = at === null ? last : entries[at];
  const kg = shown?.kg ?? weightKg;
  return (
    <Panel style={s.card}>
      <View style={s.top}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.label}>Weight</Text>
          <Text style={s.kg}>{kg === null ? 'Not logged' : formatWeight(kg, units)}</Text>
          {shown && <Text style={type.muted}>{shown.day === today.day ? 'Today' : shortDay(shown.day)}{shown.source === 'health' ? ', from Apple Health' : ''}</Text>}
        </View>
        {onLog && <Btn label={last?.day === today.day ? 'Change' : 'Log it'} a11y="Log your weight" onPress={onLog} />}
      </View>
      {entries.length > 1
        ? <Trend entries={entries} units={units} at={at} onAt={setAt} />
        : <Text style={type.muted}>{kg === null ? 'Log it to follow it here. It also sets how heavy the lift of a rank exam is.' : 'With a second one, on another day, the line starts here.'}</Text>}
    </Panel>
  );
}

function Trend({ entries, units, at, onAt }: { entries: Entry[]; units: Units; at: number | null; onAt: (i: number | null) => void }) {
  const [{ w }, onLayout] = useSize();
  const value = (e: Entry) => (units === 'metric' ? e.kg : kgToLb(e.kg));
  const values = entries.map(value), low = Math.min(...values), high = Math.max(...values);
  // Never closer than two units: a day's half pound of water is not a cliff.
  const step = [1, 2, 5, 10, 20, 50].find(n => (high - low) / n <= 3) ?? 100;
  const bottom = Math.floor((low - 0.5) / step) * step, top = Math.ceil((high + 0.5) / step) * step;
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);
  const first = dayNumber(entries[0].day), days = Math.max(1, dayNumber(entries.at(-1)!.day) - first);
  const x = (e: Entry) => PAD + ((dayNumber(e.day) - first) / days) * (w - 2 * PAD - 34), y = (v: number) => PAD + ((top - v) / (top - bottom)) * (HEIGHT - 2 * PAD);
  const pick = (px: number) => onAt(entries.reduce((best, e, i) => (Math.abs(x(e) - px) < Math.abs(x(entries[best]) - px) ? i : best), 0));
  const marked = entries[at ?? entries.length - 1], change = values.at(-1)! - values[0], unit = units === 'metric' ? 'kg' : 'lb';
  const said = Math.abs(change) < 0.05 ? 'The same as' : `${Math.abs(change).toFixed(1)} ${unit} ${change < 0 ? 'less' : 'more'} than`;

  return (
    <View style={{ gap: 6 }}>
      <View onLayout={onLayout} style={{ height: HEIGHT }} accessible accessibilityRole="image"
        accessibilityLabel={`Weight from ${shortDay(entries[0].day)} to ${shortDay(entries.at(-1)!.day)}: from ${formatWeight(entries[0].kg, units)} to ${formatWeight(entries.at(-1)!.kg, units)}`}
        onStartShouldSetResponder={() => true} onResponderGrant={e => pick(e.nativeEvent.locationX)} onResponderMove={e => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => onAt(null)} onResponderTerminate={() => onAt(null)}>
        {w > 0 && (
          <Svg width={w} height={HEIGHT} pointerEvents="none">
            {ticks.map(t => <Line key={t} x1={0} x2={w - 34} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={1} />)}
            <Path d={entries.map((e, i) => `${i ? 'L' : 'M'}${x(e)} ${y(value(e))}`).join('')} fill="none" stroke={C.ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {at !== null && <Line x1={x(marked)} x2={x(marked)} y1={0} y2={HEIGHT} stroke={C.edge} strokeWidth={1.5} />}
            <Circle cx={x(marked)} cy={y(value(marked))} r={5} fill={C.ink} stroke={C.raise} strokeWidth={2} />
          </Svg>
        )}
        {ticks.map(t => <Text key={t} style={[type.muted, type.num, s.tick, { top: y(t) - 9 }]} maxFontSizeMultiplier={1.1}>{t}</Text>)}
      </View>
      <Text style={type.muted}>{said} on {shortDay(entries[0].day)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { padding: 18, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kg: { fontFamily: F.display, fontSize: 30, lineHeight: 34, color: C.ink, fontVariant: ['tabular-nums'] },
  tick: { position: 'absolute', right: 0, width: 30, textAlign: 'right' },
});
