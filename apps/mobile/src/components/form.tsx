// Form parts shared by creating the character, signing in and the Body tab.
import { type Gear, type Limit, type Units, cmToFtIn, ftInToCm, kgToLb, lbToKg } from '@rankborn/rules';
import { type ComponentRef, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { feel } from '../lib/feel';
import { C, F } from '../lib/theme';
import { DAY_NAME } from '../lib/words';
import { Btn, Icon, say, Text, type } from './ui';

const KEYS = {
  text: { keyboardType: 'default', autoCapitalize: 'words' },
  number: { keyboardType: 'decimal-pad' },
  email: { keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email', textContentType: 'emailAddress' },
  // It submits itself with its sixth digit, so it does without the "Done" bar iOS puts over a number pad.
  code: { keyboardType: 'number-pad', autoComplete: 'one-time-code', textContentType: 'oneTimeCode', maxLength: 6 },
} as const;
/** Android draws the cursor and what is selected in a teal of its own. */
export const CARET = Platform.select({ android: { cursorColor: C.ink, selectionColor: C.edge } });

export function Field({ label, value, onChange, kind = 'text', ...rest }: {
  label: string; value: string; onChange: (v: string) => void; kind?: keyof typeof KEYS; placeholder?: string; maxLength?: number; autoFocus?: boolean; onSubmit?: () => void;
}) {
  const [on, setOn] = useState(false);
  const { onSubmit, ...input } = rest, field = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <View style={{ flex: 1, gap: 6 }}>
      {/* It is a label as on a page: a tap goes to its field, and a screen reader reads it there. */}
      <Text style={s.fieldLabel} accessible={false} importantForAccessibility="no" onPress={() => field.current?.focus()}>{label}</Text>
      <TextInput ref={field} {...KEYS[kind]} {...CARET} {...input} maxFontSizeMultiplier={1.6} style={[s.input, on && { borderColor: C.ink }]} value={value} onChangeText={onChange} placeholderTextColor={C.edge} autoCorrect={false}
        onFocus={() => setOn(true)} onBlur={() => setOn(false)} onSubmitEditing={onSubmit} returnKeyType={onSubmit ? 'go' : kind === 'code' ? 'default' : 'done'} accessibilityLabel={label} keyboardAppearance="dark" />
    </View>
  );
}

/** Whether the phone's text is so large that what goes side by side would break in the middle of a word. */
const useBigText = () => useWindowDimensions().fontScale >= 1.4;

const parse = (t: string): number | null => (t.trim() === '' ? null : Number(t.replace(',', '.')));
const show = (n: number | null, digits = 0): string => (n === null ? '' : String(Math.round(n * 10 ** digits) / 10 ** digits));

/** A height as the person writes it, handed over in cm: null when it is empty, NaN when it is not a number. Give it the units as its key. */
export function HeightField({ units, cm, onChange }: { units: Units; cm: number | null; onChange: (cm: number | null) => void }) {
  const was = cm ? cmToFtIn(cm) : [null, null];
  const [a, setA] = useState(show(units === 'metric' ? cm : was[0])), [b, setB] = useState(show(was[1]));
  if (units === 'metric') return <Field label="Height, cm" value={a} onChange={v => { setA(v); onChange(parse(v)); }} placeholder="178" kind="number" />;
  const say = (ft: string, inches: string) => onChange(parse(ft) === null ? null : ftInToCm(parse(ft)!, parse(inches) ?? 0));
  return (
    <>
      <Field label="Height, ft" value={a} onChange={v => { setA(v); say(v, b); }} placeholder="5" kind="number" />
      <Field label="in" value={b} onChange={v => { setB(v); say(a, v); }} placeholder="10" kind="number" />
    </>
  );
}

/** A weight, handed over in kg the same way. */
export function WeightField({ units, kg, onChange, autoFocus }: { units: Units; kg: number | null; onChange: (kg: number | null) => void; autoFocus?: boolean }) {
  const metric = units === 'metric';
  const [t, setT] = useState(show(kg === null || metric ? kg : kgToLb(kg), 1));
  return (
    <Field label={`Weight, ${metric ? 'kg' : 'lb'}`} value={t} kind="number" placeholder={metric ? '77' : '170'} autoFocus={autoFocus}
      onChange={v => { setT(v); const n = parse(v); onChange(n === null || metric ? n : lbToKg(n)); }} />
  );
}
/** What the server takes (supabase/functions/act). An empty one is fine. */
export const okHeight = (cm: number | null): boolean => cm === null || (cm >= 50 && cm <= 300);
export const okWeight = (kg: number | null): boolean => kg === null || (kg >= 20 && kg <= 500);
export const round2 = (n: number | null): number | null => n && Math.round(n * 100) / 100;

/** One choice in a list: a square that shows a check when it is on. `one` is for a choice that turns the others off. */
export function Pick({ on, onPress, label, sub, one }: { on: boolean; onPress: () => void; label: string; sub?: string; one?: boolean }) {
  return (
    <Pressable style={({ pressed }) => [s.pick, on && s.pickOn, pressed && { opacity: 0.8 }]} onPress={() => { feel.pick(); onPress(); }}
      accessibilityRole={one ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }}>
      <View style={[s.box, on && { backgroundColor: C.ink, borderColor: C.ink }]}>{on && <Icon name="check" size={18} color={C.void} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{label}</Text>
        {sub && <Text style={type.muted}>{sub}</Text>}
      </View>
    </Pressable>
  );
}

export function UnitsPick({ units, onChange }: { units: Units; onChange: (u: Units) => void }) {
  const big = useBigText();
  return (
    <View style={[s.row, big && { flexDirection: 'column' }]}>
      <Pick one on={units === 'imperial'} onPress={() => onChange('imperial')} label="Imperial" sub="lb, ft, in" />
      <Pick one on={units === 'metric'} onPress={() => onChange('metric')} label="Metric" sub="kg, cm" />
    </View>
  );
}

export const GEAR_NAME: Record<Gear, string> = {
  dumbbells: 'Dumbbells', barbell: 'Barbell and bench', pullup: 'Pull-up bar', bands: 'Resistance bands', kettlebell: 'Kettlebell', rope: 'Jump rope', bike: 'Bicycle',
};
/** A list to pick any of. */
export const Picks = <T extends Limit | Gear>({ names, on, onChange }: { names: Record<T, string>; on: T[]; onChange: (on: T[]) => void }) =>
  (Object.keys(names) as T[]).map(id => (
    <Pick key={id} on={on.includes(id)} label={names[id]} onPress={() => onChange(on.includes(id) ? on.filter(x => x !== id) : [...on, id])} />
  ));

/** A row of small choices, one at a time: the days of the week, an hour, a number. */
export function Chips<T extends string | number>({ all, on, onPick, name, sub, a11y }: {
  all: T[]; on: (v: T) => boolean; onPick: (v: T) => void; name: (v: T) => string; sub?: (v: T) => string; a11y?: (v: T) => string;
}) {
  const big = useBigText();
  return (
    <View style={[s.chips, big && { flexWrap: 'wrap' }]}>
      {all.map(v => (
        <Pressable key={v} style={[s.chip, big && s.chipBig, sub && { minHeight: 64 }, on(v) && s.pickOn]} onPress={() => { feel.pick(); onPick(v); }} accessibilityRole="button" accessibilityState={{ selected: on(v) }}
          accessibilityLabel={a11y?.(v) ?? name(v)}>
          <Text style={s.fieldLabel} numberOfLines={1}>{name(v)}</Text>
          {sub && <Text style={type.muted}>{sub(v)}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

/** A value moved one step at a time between two ends. */
export const Stepper = ({ value, min, max, onChange, name, a11y }: { value: number; min: number; max: number; onChange: (n: number) => void; name: (n: number) => string; a11y: string }) => (
  <View style={s.stepper}>
    <Btn label="−" a11y={`${a11y}: earlier`} disabled={value <= min} onPress={() => { feel.pick(); onChange(value - 1); say(name(value - 1)); }} />
    <Text style={[type.h2, type.num]}>{name(value)}</Text>
    <Btn label="+" a11y={`${a11y}: later`} disabled={value >= max} onPress={() => { feel.pick(); onChange(value + 1); say(name(value + 1)); }} />
  </View>
);

/** The week, to pick one or two rest days: a third takes the place of the first, and the last one stays. */
export const Days = ({ rest, onChange }: { rest: number[]; onChange: (rest: number[]) => void }) => (
  <>
    <Chips all={[0, 1, 2, 3, 4, 5, 6]} on={d => rest.includes(d)} name={d => DAY_NAME[d].slice(0, 3)} sub={d => (rest.includes(d) ? 'Rest' : 'Train')}
      a11y={d => `${DAY_NAME[d]}, ${rest.includes(d) ? 'rest' : 'train'}`}
      onPick={d => onChange(!rest.includes(d) ? [...rest.slice(-1), d] : rest.length > 1 ? rest.filter(x => x !== d) : rest)} />
    <Text style={type.muted}>You train {7 - rest.length} days a week. At least one rest day, two at most.</Text>
  </>
);

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, minHeight: 48, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center', gap: 2 },
  chipBig: { flexGrow: 0, flexBasis: '23%' },
  fieldLabel: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  input: { height: 56, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.void, color: C.ink, fontFamily: F.body, fontSize: 18 },
  pick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge },
  pickOn: { borderColor: C.ink, backgroundColor: C.raise2 },
  box: { width: 22, height: 22, borderRadius: 2, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
});
