// The base components of docs/design/rankborn.css, drawn for React Native.
import { StatusBar } from 'expo-status-bar';
import { Children, createContext, type ReactNode, use, useEffect, useId, useLayoutEffect, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, Pressable, Text as RNText, ScrollView, type StyleProp, StyleSheet, type TextProps, type TextStyle, useWindowDimensions, View, type ViewProps, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../lib/feel';
import { C, CUT, F, HOT, RAMP, TARGET } from '../lib/theme';
import { type Drawing, PAINT } from './brand';

/** How far a text may grow with the phone's text size: the larger it already is, the less, as the system's own styles do. */
export const grows = (fontSize = 16): number => (fontSize >= 40 ? 1.15 : fontSize >= 22 ? 1.4 : 2);
const Cap = createContext(0);
/** Every text of the app. A place with no room to grow gives its own `maxFontSizeMultiplier`; a text inside another grows with it. */
export function Text({ style, maxFontSizeMultiplier, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style), cap = maxFontSizeMultiplier ?? (use(Cap) || grows(flat?.fontSize));
  // Android holds the letters to that limit and not the line's height nor its spacing: past it, all three are worked out here.
  const past = useWindowDimensions().fontScale > cap && Platform.OS === 'android' && flat;
  const own = past ? Object.fromEntries((['fontSize', 'lineHeight', 'letterSpacing'] as const).flatMap(k => (flat[k] ? [[k, flat[k] * cap]] : []))) : null;
  return <Cap value={cap}><RNText style={own ? [flat, own] : style} allowFontScaling={!own} maxFontSizeMultiplier={cap} {...props} /></Cap>;
}

/** Tells whoever has a screen reader on, after what it is saying. */
export const say = (words: string): void => AccessibilityInfo.announceForAccessibilityWithOptions(words, { queue: true });
/** A text that comes up as an answer, read aloud as it does: Android reads a live region by itself, and an iPhone is told. */
export function Said({ style, children }: { style?: StyleProp<TextStyle>; children: ReactNode }) {
  const words = Children.toArray(children).join('');
  useEffect(() => { if (Platform.OS === 'ios') say(words); }, [words]);
  return <Text style={style} accessibilityLiveRegion="polite">{children}</Text>;
}

export const useSize = () => {
  const [size, setSize] = useState({ w: 0, h: 0 });
  return [size, (e: { nativeEvent: { layout: { width: number; height: number } } }) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })] as const;
};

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

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * A bar: a trough with an edge, so an empty bar still shows. Heat is today's effort, and shows the ramp up to its
 * share, like a thermometer; XP and stats stay cold. It moves to each new value, or from one it is given.
 */
export function Bar({ value, from, kind = 'heat', slim, delay = 0 }: { value: number; from?: number; kind?: 'heat' | 'xp' | 'stat'; slim?: boolean; delay?: number }) {
  const p = clamp01(value);
  const at = useSharedValue(clamp01(from ?? value));
  useEffect(() => {
    const t = setTimeout(() => at.set(withTiming(p, { duration: 650, easing: Easing.out(Easing.cubic) })), delay);
    return () => clearTimeout(t);
  }, [at, delay, p]);
  // The fill is whole and a lid covers what is not reached: only a transform moves.
  const lid = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - at.get() }] }));
  return (
    <View style={[s.track, { height: slim ? 8 : 12 }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
      <View style={[StyleSheet.absoluteFill, kind === 'heat' ? { backgroundImage: RAMP } : { backgroundColor: kind === 'xp' ? C.ink : C.ink2 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.void, transformOrigin: 'right' }, lid]} />
      <View style={[StyleSheet.absoluteFill, s.trackEdge]} />
    </View>
  );
}

export function Btn({ label, onPress, kind = 'default', block, disabled, hot, a11y, small }: {
  label: string; onPress?: () => void; kind?: 'default' | 'primary' | 'quiet'; block?: boolean; disabled?: boolean; small?: boolean;
  /** What a screen reader says, when the label alone is not enough ("+"). */
  a11y?: string;
  /** On a hot surface: ember instead of ink. */
  hot?: boolean;
}) {
  const ink = kind === 'primary' ? (hot ? C.t6 : C.void) : hot ? C.ember : kind === 'quiet' ? C.ink2 : C.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={a11y ?? label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        s.btn, block && s.block, small && { paddingHorizontal: 14 }, { borderColor: kind === 'quiet' ? 'transparent' : hot ? C.ember : kind === 'primary' ? C.ink : C.edge },
        kind === 'primary' && { backgroundColor: hot ? C.ember : C.ink }, pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] }, disabled && { opacity: 0.45 },
      ]}
    >
      <Text style={[s.btnText, { color: ink }, kind === 'quiet' && s.quietText]} maxFontSizeMultiplier={small ? 1.4 : grows()}>{kind === 'quiet' ? label : label.toUpperCase()}</Text>
    </Pressable>
  );
}

const ICON = { close: 'M6 6l12 12M18 6L6 18', back: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6', check: 'M5 12.5l4.5 4.5L19 7.5', wait: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' };
export const Icon = ({ name, color = C.ink, size = 22 }: { name: keyof typeof ICON; color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICON[name]} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
export const IconBtn = ({ name, a11y, onPress, hot, disabled }: { name: keyof typeof ICON; a11y: string; onPress: () => void; hot?: boolean; disabled?: boolean }) => (
  <Pressable style={({ pressed }) => [s.icon, hot && { borderColor: C.ember }, pressed && { opacity: 0.7 }, disabled && { opacity: 0.35 }]} onPress={onPress} disabled={disabled}
    accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ disabled }}>
    <Icon name={name} color={hot ? C.ember : C.ink} />
  </Pressable>
);

/** A short state, always in words. */
export const Chip = ({ label }: { label: string }) => (
  <View style={s.chip}><Text style={s.chipText} maxFontSizeMultiplier={1.5}>{label.toUpperCase()}</Text></View>
);

/** A number that counts up to each new value, or from one it is given. */
export function Num({ value, from, delay = 0, format = n => String(Math.round(n)), ...text }: {
  value: number; from?: number; delay?: number; format?: (n: number) => string;
} & Pick<TextProps, 'style' | 'maxFontSizeMultiplier'>) {
  const [shown, setShown] = useState(from ?? value);
  useEffect(() => {
    if (shown === value) return;
    let frame = 0;
    const start = performance.now() + delay, was = shown, took = Math.min(900, 260 + Math.abs(value - was) * 14);
    const step = () => {
      const k = clamp01((performance.now() - start) / took), eased = 1 - (1 - k) ** 3;
      setShown(k >= 1 ? value : was + (value - was) * eased);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps -- it starts from whatever is shown when the value changes
  return <Text {...text} accessibilityLabel={format(value)}>{format(shown)}</Text>;
}

/** The way out of a pop-up without its buttons: Android's Back and VoiceOver's escape. */
type Out = { onBack: () => void };

/** The System: no voice, a pop-up with text, edged with today's heat. */
export function SysWindow({ visible, title, children, heat = 0, actions, onBack }: Out & { visible: boolean; title: string; children?: ReactNode; heat?: number; actions: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onBack} statusBarTranslucent>
      <View style={s.scrim}>
        <Animated.View style={s.dim} entering={FadeIn.duration(160)} />
        <Animated.View entering={ZoomIn.springify().damping(17).stiffness(190).withInitialValues({ transform: [{ scale: 0.86 }] })} accessibilityViewIsModal onAccessibilityEscape={onBack}>
          <Panel style={s.sys} border={C.ink} fill={C.void}>
            <View style={s.heat} pointerEvents="none"><View style={[StyleSheet.absoluteFill, { backgroundImage: RAMP }]} /><View style={[s.heatLid, { left: `${clamp01(heat) * 100}%` }]} /></View>
            <Text style={s.sysTag}>SYSTEM</Text>
            <Text style={s.sysTitle} accessibilityRole="header">{title}</Text>
            {children}
            <View style={s.sysActions}>{actions}</View>
          </Panel>
        </Animated.View>
      </View>
    </Modal>
  );
}

const FootSlot = createContext<(foot: ReactNode) => void>(() => {});
/** What a sheet asks for. It is written among the sheet's children, beside the state it uses, and stays in view under
 *  what scrolls. One to a sheet. */
export function Foot({ children }: { children: ReactNode }) {
  const put = use(FootSlot);
  useLayoutEffect(() => put(children), [put, children]);
  useLayoutEffect(() => () => put(null), [put]);
  return null;
}

/** A sheet from the bottom of the screen: How, the swap, a point placed, the day cleared. Pull it down to close it. */
export function Sheet({ visible, onClose, children, hot }: { visible: boolean; onClose: () => void; children: ReactNode; hot?: boolean }) {
  const { top, bottom } = useSafeAreaInsets();
  const [foot, setFoot] = useState<ReactNode>(null);
  const y = useSharedValue(0);
  useEffect(() => { if (visible) y.set(0); }, [visible, y]);
  const pull = Gesture.Pan()
    .onUpdate(e => { y.set(Math.max(0, e.translationY)); })
    .onEnd(e => { if (e.translationY > 110 || e.velocityY > 900) scheduleOnRN(onClose); else y.set(withSpring(0, { damping: 20, stiffness: 220 })); });
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {/* The sheet rides up with the keyboard, so a field in it stays in view. */}
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior="padding">
          {/* The backdrop closes the sheet on a tap; it is not an element of its own, so a screen reader reaches what the sheet holds. */}
          <Pressable style={[StyleSheet.absoluteFill, s.sheetScrim]} onPress={onClose} accessible={false} />
          <Animated.View style={[s.sheet, { marginTop: top + 12 }, hot && { backgroundImage: HOT }, moved]} accessibilityViewIsModal onAccessibilityEscape={onClose}>
            <GestureDetector gesture={pull}>
              <View style={s.grabArea}><View style={[s.grab, hot && { backgroundColor: C.ember }]} /></View>
            </GestureDetector>
            <ScrollView contentContainerStyle={s.sheetBody} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
              <FootSlot value={setFoot}>{children}</FootSlot>
            </ScrollView>
            <View style={[s.sheetFoot, hot && { borderTopWidth: 0 }, { paddingBottom: Platform.OS === 'android' ? bottom + 12 : Math.max(20, bottom) }]}>{foot}</View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** A moment that takes the whole screen: a level, a rank. `art` takes the figure's place. */
export function Moment({ visible, label, figure, art, title, children, actions, onBack }: Out & { visible: boolean; label: string; figure?: string; art?: ReactNode; title: string; children?: ReactNode; actions: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onBack} statusBarTranslucent>
      {visible && <StatusBar style="dark" />}
      <View style={[s.moment, { paddingTop: top + 48, paddingBottom: bottom + 20 }]} accessibilityViewIsModal onAccessibilityEscape={onBack}>
        <Animated.Text style={s.momentLabel} maxFontSizeMultiplier={1.4} entering={FadeIn.delay(120)}>{label.toUpperCase()}</Animated.Text>
        {art ?? <Animated.Text style={s.momentFigure} allowFontScaling={false} entering={ZoomIn.delay(180).springify().damping(11).stiffness(120)}>{figure}</Animated.Text>}
        <Animated.View entering={FadeIn.delay(480)} style={{ gap: 12 }}>
          <Text style={[s.sysTitle, { color: C.ember, fontSize: 28, lineHeight: 32 }]} accessibilityRole="header">{title}</Text>
          {children}
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Animated.View entering={FadeIn.delay(700)} style={{ gap: 10 }}>{actions}</Animated.View>
      </View>
    </Modal>
  );
}

/** The name or the logo, as docs/design/brand.mjs draws them. */
export function Brand({ art, height }: { art: Drawing; height: number }) {
  const id = 'b' + useId().replace(/[^a-zA-Z0-9]/g, ''); // SVG ids must be plain: React's carry colons
  const used = [...new Set(art.layers.map(([paint]) => paint).filter(p => p in PAINT))];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Rankborn">
      <Svg width={height * art.ratio} height={height} viewBox={art.box}>
        <Defs>
          {used.map(p => {
            const [[x1, y1], [x2, y2], stops] = PAINT[p];
            return <LinearGradient key={p} id={id + p} x1={x1} y1={y1} x2={x2} y2={y2}>{stops.map(([at, colour]) => <Stop key={at} offset={at} stopColor={colour} />)}</LinearGradient>;
          })}
        </Defs>
        {art.layers.map(([paint, d], i) => <Path key={i} d={d} fill={paint in PAINT ? `url(#${id + paint})` : paint} fillRule="evenodd" />)}
      </Svg>
    </View>
  );
}

/** The sections at the foot of the app: the line slides to the one that is open. */
export function TabBar({ names, on, onPick }: { names: string[]; on: number; onPick: (i: number) => void }) {
  const { bottom } = useSafeAreaInsets();
  const [{ w }, onLayout] = useSize();
  const each = w / names.length, x = useSharedValue(on);
  useEffect(() => { x.set(withSpring(on, { damping: 22, stiffness: 260 })); }, [on, x]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: (x.get() + 0.32) * each }] }));
  return (
    // "Today, tab, 1 of 3" comes from the bar's role, and each system knows only its own name for it.
    <View style={[s.tabs, { paddingBottom: bottom }]} accessibilityRole={Platform.OS === 'ios' ? 'tabbar' : 'tablist'} onLayout={onLayout}>
      {w > 0 && <Animated.View style={[s.tabLine, { width: each * 0.36 }, line]} />}
      {names.map((t, i) => (
        <Pressable key={t} style={s.tab} accessibilityRole="tab" accessibilityLabel={t} accessibilityState={{ selected: i === on }} onPress={() => { if (i !== on) feel.pick(); onPick(i); }}>
          <Text style={[s.tabText, i === on && { color: C.ink }]} maxFontSizeMultiplier={1.2}>{t.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The head of a screen that is not a section: a way back and its name. */
export const Head = ({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) => (
  <View style={s.head}>
    <IconBtn name="back" a11y="Back" onPress={onBack} />
    <Text style={[type.h2, { flex: 1 }]} accessibilityRole="header">{title}</Text>
    {right}
  </View>
);

/** A screen inside the phone's own bars. The library's view of this name missed Android's navigation bar on the screen
 *  that is drawn under the splash; its hook does not. */
export function SafeAreaView({ edges, style, ...rest }: ViewProps & { edges?: 'top'[] }) {
  const { top, bottom } = useSafeAreaInsets(), { padding = 0 } = StyleSheet.flatten(style) as { padding?: number };
  return <View style={[style, { paddingTop: top + padding, paddingBottom: (edges ? 0 : bottom) + padding }]} {...rest} />;
}

/** A row that opens something. */
export const Row = ({ label, detail, onPress, line }: { label: string; detail?: string; onPress: () => void; line?: boolean }) => (
  <Pressable style={({ pressed }) => [s.row, line && s.rowLine, pressed && { opacity: 0.7 }]} onPress={onPress} accessibilityRole="button">
    <View style={{ flex: 1 }}>
      <Text style={[type.body, { fontFamily: F.semi }]}>{label}</Text>
      {detail ? <Text style={type.muted}>{detail}</Text> : null}
    </View>
    <Icon name="next" size={20} />
  </Pressable>
);

export const type = StyleSheet.create({
  h1: { fontFamily: F.display, fontSize: 28, lineHeight: 32, color: C.ink },
  h2: { fontFamily: F.semi, fontSize: 20, lineHeight: 26, color: C.ink },
  h3: { fontFamily: F.semi, fontSize: 16, lineHeight: 20, color: C.ink },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.ink },
  lead: { fontFamily: F.body, fontSize: 17, lineHeight: 25, color: C.ink2 },
  muted: { fontFamily: F.body, fontSize: 13, lineHeight: 18, color: C.ink2 },
  label: { fontFamily: F.semi, fontSize: 14, lineHeight: 18, color: C.ink2, letterSpacing: 1.1, textTransform: 'uppercase' },
  num: { fontVariant: ['tabular-nums'] },
  /** Something the person must read: a refusal, a missing field. In words and with weight; warm colours are effort only. */
  alert: { fontFamily: F.medium, fontSize: 16, lineHeight: 23, color: C.ink },
});

const s = StyleSheet.create({
  track: { borderRadius: 3, overflow: 'hidden', backgroundColor: C.void },
  trackEdge: { borderRadius: 3, borderWidth: 1.5, borderColor: C.edge },
  btn: { minHeight: TARGET, minWidth: TARGET, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 3, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  block: { alignSelf: 'stretch', minHeight: 56 },
  btnText: { fontFamily: F.semi, fontSize: 15, letterSpacing: 1.2, textAlign: 'center' },
  quietText: { fontFamily: F.medium, letterSpacing: 0, textDecorationLine: 'underline' },
  icon: { width: TARGET, height: TARGET, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 28, paddingHorizontal: 10, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, justifyContent: 'center' },
  chipText: { fontFamily: F.semi, fontSize: 13, letterSpacing: 1, color: C.ink },
  scrim: { flex: 1, justifyContent: 'center', padding: 20 },
  // Android may animate it at the size it first guessed, without the bars: it reaches past the bottom edge.
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -200, backgroundColor: 'rgba(6,11,23,0.82)' },
  sys: { paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, gap: 12 },
  heat: { position: 'absolute', left: 20, right: 34, top: -1, height: 3 },
  heatLid: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: C.ink },
  sysTag: { fontFamily: F.semi, fontSize: 13, letterSpacing: 2, color: C.ink2 },
  sysTitle: { fontFamily: F.display, fontSize: 24, lineHeight: 28, color: C.ink },
  sysActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  sheetScrim: { backgroundColor: 'rgba(6,11,23,0.7)' },
  sheet: { backgroundColor: C.raise, borderTopLeftRadius: 6, borderTopRightRadius: 6, overflow: 'hidden', flexShrink: 1 },
  sheetBody: { paddingHorizontal: 20, paddingBottom: 16, gap: 14 },
  sheetFoot: { paddingHorizontal: 20, paddingTop: 14, gap: 10, borderTopWidth: 1, borderTopColor: C.line },
  grabArea: { alignItems: 'center', paddingTop: 12, paddingBottom: 18 },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.edge },
  moment: { flex: 1, paddingHorizontal: 24, gap: 12, backgroundImage: HOT },
  momentLabel: { fontFamily: F.semi, fontSize: 16, letterSpacing: 1.3, color: C.ember },
  momentFigure: { fontFamily: F.display, fontSize: 148, lineHeight: 150, color: C.ember, fontVariant: ['tabular-nums'], alignSelf: 'flex-start' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  tabLine: { position: 'absolute', top: -1, left: 0, height: 3, backgroundColor: C.ink },
  tabText: { fontFamily: F.semi, fontSize: 14, letterSpacing: 1.1, color: C.ink2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
});
