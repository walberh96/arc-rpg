// The base components of docs/design/arc-rpg.css, drawn for React Native.
import { router } from 'expo-router';
import { type ReactNode, useId, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { C, CUT, F, TARGET, THERMAL } from '../lib/theme';

const useSize = () => {
  const [size, setSize] = useState({ w: 0, h: 0 });
  return [size, (e: { nativeEvent: { layout: { width: number; height: number } } }) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })] as const;
};
// SVG ids must be plain: React's ids carry colons.
const useSvgId = () => 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');

/** A panel with two cut corners, its border drawn along the cuts. */
export function Panel({ children, style, border = C.edge, fill = C.raise }: { children: ReactNode; style?: StyleProp<ViewStyle>; border?: string; fill?: string }) {
  const [{ w, h }, onLayout] = useSize();
  const k = 0.75; // half the stroke, so the border sits inside the panel
  return (
    <View style={style} onLayout={onLayout}>
      {w > 0 && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={w} height={h}>
            <Polygon points={`${k},${k} ${w - CUT},${k} ${w - k},${CUT} ${w - k},${h - k} ${CUT},${h - k} ${k},${h - CUT}`} fill={fill} stroke={border} strokeWidth={1.5} />
          </Svg>
        </View>
      )}
      {children}
    </View>
  );
}

/** The thermal ramp across a width, shown up to a share of it, like a thermometer. */
function Ramp({ w, h, share, rx = 0 }: { w: number; h: number; share: number; rx?: number }) {
  const id = useSvgId();
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={w} y2="0" gradientUnits="userSpaceOnUse">
          {THERMAL.map(([o, c]) => <Stop key={o} offset={o} stopColor={c} />)}
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w * share} height={h} rx={rx} fill={`url(#${id})`} />
    </>
  );
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** A bar: a trough with an edge, so an empty bar still shows. Heat is today's effort; XP and stats stay cold. */
export function Bar({ value, kind = 'heat', slim }: { value: number; kind?: 'heat' | 'xp' | 'stat'; slim?: boolean }) {
  const [{ w }, onLayout] = useSize();
  const h = slim ? 8 : 12, p = clamp01(value);
  return (
    <View style={{ height: h }} onLayout={onLayout} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Rect x={0} y={0} width={w} height={h} rx={3} fill={C.void} />
          {kind === 'heat' ? <Ramp w={w} h={h} share={p} rx={3} /> : <Rect x={0} y={0} width={w * p} height={h} rx={3} fill={kind === 'xp' ? C.ink : C.ink2} />}
          <Rect x={0.75} y={0.75} width={w - 1.5} height={h - 1.5} rx={2.5} fill="none" stroke={C.edge} strokeWidth={1.5} />
        </Svg>
      )}
    </View>
  );
}

export function Btn({ label, onPress, onLongPress, kind = 'default', block, disabled, hot, a11y }: {
  label: string;
  /** What a screen reader says, when the label alone is not enough ("+"). */
  a11y?: string; onPress?: () => void; onLongPress?: () => void; kind?: 'default' | 'primary' | 'quiet'; block?: boolean; disabled?: boolean;
  /** On a hot surface: ember instead of ink. */
  hot?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={a11y} disabled={disabled}
      onPress={onPress} onLongPress={onLongPress} delayLongPress={600}
      style={({ pressed }) => [s.btn, block && s.block, kind === 'primary' && s.primary, kind === 'quiet' && s.quiet, hot && { borderColor: C.ember }, hot && kind === 'primary' && { backgroundColor: C.ember }, (pressed || disabled) && { opacity: disabled ? 0.5 : 0.8 }]}
    >
      <Text style={[s.btnText, kind === 'primary' && { color: C.void }, kind === 'quiet' && s.quietText, hot && { color: kind === 'primary' ? C.t6 : C.ember }]}>{kind === 'quiet' ? label : label.toUpperCase()}</Text>
    </Pressable>
  );
}

/** A short state, always in words. */
export const Chip = ({ label }: { label: string }) => (
  <View style={s.chip}><Text style={s.chipText}>{label.toUpperCase()}</Text></View>
);

/** The System: no voice, a pop-up with text, edged with today's heat. */
export function SysWindow({ visible, title, children, heat, actions }: { visible: boolean; title: string; children: ReactNode; heat: number; actions: ReactNode }) {
  const [{ w }, onLayout] = useSize();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={s.scrim}>
        <Panel style={s.sys} border={C.ink} fill={C.void}>
          <View style={s.heat} onLayout={onLayout} pointerEvents="none">
            {w > 0 && <Svg width={w} height={3}><Ramp w={w} h={3} share={clamp01(heat)} /></Svg>}
          </View>
          <Text style={s.sysTag}>SYSTEM</Text>
          <Text style={s.sysTitle} accessibilityRole="header">{title}</Text>
          {children}
          <View style={s.sysActions}>{actions}</View>
        </Panel>
      </View>
    </Modal>
  );
}

/** A sheet from the bottom of the screen: How, the swap, a re-test, the day cleared. */
export function Sheet({ visible, onClose, children, hot }: { visible: boolean; onClose: () => void; children: ReactNode; hot?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {/* The sheet rides up with the keyboard, so a field in it stays in view. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* The backdrop closes the sheet on a tap; it is not an element of its own, so a screen reader reaches what the sheet holds. */}
        <Pressable style={s.sheetScrim} onPress={onClose} accessible={false}>
          <Pressable style={[s.sheet, { paddingBottom: 20 + bottom }, hot && { backgroundColor: 'transparent' }]} onPress={() => {}} accessible={false} accessibilityViewIsModal>
            {hot && <HotFace />}
            <View style={[s.grab, hot && { backgroundColor: C.ember }]} />
            {children}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** The hot face: the surface of a moment, today's effort at its peak. */
function HotFace() {
  const [{ w, h }, onLayout] = useSize();
  const id = useSvgId();
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none">
      {w > 0 && (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ffd45e" /><Stop offset="0.5" stopColor="#ff9a2e" /><Stop offset="1" stopColor={THERMAL[3][1]} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}

/** A moment that takes the whole screen: a level, a rank. */
export function Moment({ visible, label, figure, title, children, actions }: { visible: boolean; label: string; figure: string; title: string; children?: ReactNode; actions: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent>
      <View style={[s.moment, { paddingTop: top + 48, paddingBottom: bottom + 20 }]}>
        <HotFace />
        <Text style={[s.momentLabel]}>{label.toUpperCase()}</Text>
        <Text style={s.momentFigure}>{figure}</Text>
        <Text style={[s.sysTitle, { color: C.ember, fontSize: 28, lineHeight: 32 }]}>{title}</Text>
        {children}
        <View style={{ flex: 1 }} />
        <View style={{ gap: 10 }}>{actions}</View>
      </View>
    </Modal>
  );
}

/** The mark: an open arc in the ramp's colours. */
export function Mark({ size = 92 }: { size?: number }) {
  const id = useSvgId();
  return (
    <Svg width={size} height={size} viewBox="0 0 88 88" accessible={false}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor={THERMAL[0][1]} />
          <Stop offset="0.5" stopColor={THERMAL[2][1]} />
          <Stop offset="1" stopColor={THERMAL[4][1]} />
        </LinearGradient>
      </Defs>
      <Path d="M22 50A22 22 0 1 1 46 71" fill="none" stroke={`url(#${id})`} strokeWidth={9} strokeLinecap="round" />
    </Svg>
  );
}

/** The sections at the foot of the app. */
export function Tabs({ on }: { on: 'today' | 'character' | 'body' }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[s.tabs, { paddingBottom: bottom }]} accessibilityRole="tablist">
      {(['today', 'character', 'body'] as const).map(t => (
        <Pressable key={t} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: t === on }} onPress={() => t !== on && router.replace(`/${t}`)}>
          {t === on && <View style={s.tabLine} />}
          <Text style={[s.tabText, t === on && { color: C.ink }]}>{t.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const type = StyleSheet.create({
  h1: { fontFamily: F.display, fontSize: 28, lineHeight: 32, color: C.ink },
  h2: { fontFamily: F.semi, fontSize: 20, lineHeight: 26, color: C.ink },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.ink },
  lead: { fontFamily: F.body, fontSize: 17, lineHeight: 25, color: C.ink2 },
  muted: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.ink2 },
  label: { fontFamily: F.semi, fontSize: 14, lineHeight: 18, color: C.ink2, letterSpacing: 1.1, textTransform: 'uppercase' },
  num: { fontVariant: ['tabular-nums'] },
});

const s = StyleSheet.create({
  btn: { minHeight: TARGET, paddingHorizontal: 20, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
  block: { alignSelf: 'stretch', minHeight: 56 },
  primary: { backgroundColor: C.ink, borderColor: C.ink },
  quiet: { borderColor: 'transparent' },
  btnText: { fontFamily: F.semi, fontSize: 15, letterSpacing: 1.2, color: C.ink, textAlign: 'center' },
  quietText: { fontFamily: F.medium, letterSpacing: 0, color: C.ink2, textDecorationLine: 'underline' },
  chip: { alignSelf: 'flex-start', minHeight: 28, paddingHorizontal: 10, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, justifyContent: 'center' },
  chipText: { fontFamily: F.semi, fontSize: 13, letterSpacing: 1, color: C.ink },
  scrim: { flex: 1, backgroundColor: 'rgba(6,11,23,0.82)', justifyContent: 'center', padding: 20 },
  sys: { paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, gap: 12 },
  heat: { position: 'absolute', left: 20, right: 34, top: -1, height: 3 },
  sysTag: { fontFamily: F.semi, fontSize: 13, letterSpacing: 2, color: C.ink2 },
  sysTitle: { fontFamily: F.display, fontSize: 24, lineHeight: 28, color: C.ink },
  sysActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  sheetScrim: { flex: 1, backgroundColor: 'rgba(6,11,23,0.7)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.raise, paddingHorizontal: 20, paddingTop: 12, gap: 14, borderTopLeftRadius: 6, borderTopRightRadius: 6, overflow: 'hidden', maxHeight: '88%' },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.edge },
  moment: { flex: 1, paddingHorizontal: 24, gap: 12 },
  momentLabel: { fontFamily: F.semi, fontSize: 16, letterSpacing: 1.3, color: C.ember },
  momentFigure: { fontFamily: F.display, fontSize: 148, lineHeight: 150, color: C.ember, fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  tabLine: { position: 'absolute', top: -1, left: '32%', right: '32%', height: 3, backgroundColor: C.ink },
  tabText: { fontFamily: F.semi, fontSize: 14, letterSpacing: 1.1, color: C.ink2 },
});
