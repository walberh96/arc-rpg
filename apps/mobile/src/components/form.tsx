// Form parts shared by creating the character and the Body tab: a labelled field and a pick.
import type { Gear, Limit } from '@arc-rpg/rules';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C, F } from '../lib/theme';
import { type } from './ui';

export function Field({ label, value, onChange, placeholder, numeric, email, maxLength }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean; email?: boolean; maxLength?: number }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput style={s.input} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.edge}
        keyboardType={numeric ? 'decimal-pad' : email ? 'email-address' : 'default'} autoCapitalize={email ? 'none' : 'sentences'} autoComplete={email ? 'email' : undefined}
        autoCorrect={false} maxLength={maxLength} accessibilityLabel={label} />
    </View>
  );
}

/** One choice in a list: a square that shows a check when it is on. */
export function Pick({ on, onPress, label, sub }: { on: boolean; onPress: () => void; label: string; sub?: string }) {
  return (
    <Pressable style={[s.pick, on && s.pickOn]} onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={[s.box, on && { backgroundColor: C.ink, borderColor: C.ink }]}>
        {on && <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={C.void} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{label}</Text>
        {sub && <Text style={type.muted}>{sub}</Text>}
      </View>
    </Pressable>
  );
}

export const LIMITS: [Limit, string][] = [['run', 'Running'], ['impact', 'Jumping or high impact'], ['floor', 'Getting down on the floor'], ['knees', 'Squatting or kneeling'], ['push', 'Pushing with my arms'], ['hands', 'Using my hands or wrists'], ['stand', 'Exercising on my feet']];
export const GEAR: [Gear, string][] = [['dumbbells', 'Dumbbells'], ['barbell', 'Barbell and bench'], ['pullup', 'Pull-up bar'], ['bands', 'Resistance bands'], ['kettlebell', 'Kettlebell'], ['rope', 'Jump rope']];
export const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The week, to pick one or two rest days: a third, or none, is not taken. */
export function Days({ rest, onChange }: { rest: number[]; onChange: (rest: number[]) => void }) {
  return (
    <>
      <View style={s.days}>
        {DAYS.map((d, i) => {
          const on = rest.includes(i), next = on ? rest.filter(x => x !== i) : [...rest, i];
          return (
            <Pressable key={d} style={[s.day, on && s.pickOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${d}, ${on ? 'rest' : 'train'}`}
              onPress={() => next.length >= 1 && next.length <= 2 && onChange(next)}>
              <Text style={s.fieldLabel}>{d}</Text>
              <Text style={type.muted}>{on ? 'Rest' : 'Train'}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={type.muted}>You train {7 - rest.length} days a week. Rest: {rest.slice().sort().map(i => DAYS[i]).join(' and ')}.</Text>
    </>
  );
}

const s = StyleSheet.create({
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 64, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center', gap: 2 },
  fieldLabel: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  input: { height: 56, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.void, color: C.ink, fontFamily: F.body, fontSize: 18 },
  pick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge },
  pickOn: { borderColor: C.ink, backgroundColor: C.raise2 },
  box: { width: 22, height: 22, borderRadius: 2, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
});
