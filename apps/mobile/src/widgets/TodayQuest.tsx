// The widget: the day's heat as a ring, the next quest, and on the wide one the four of them. It runs by itself in the
// widget extension, so it can use nothing declared outside the function; lib/glance.ts works out everything it says.
import { AccessoryWidgetBackground, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement, accessibilityLabel, containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, tint, widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { type Glance, NO_GLANCE } from '../lib/glance';

function TodayQuest(p: Glance, env: WidgetEnvironment) {
  'widget';
  const family = env.widgetFamily;
  const said = `${p.count ? `${p.count.replace('/', ' of ')} quests done. ` : ''}${p.over}: ${p.title}, ${p.detail}`;
  // The count sits over the ring in a stack: the gauge's own label is not drawn in a widget.
  const ring = (ink: string | null) => (
    <ZStack>
      <Gauge value={p.heat} modifiers={[gaugeStyle('circularCapacity'), ...(ink ? [tint(ink === p.ink ? p.colour : ink)] : [])]} />
      {p.count
        ? <Text modifiers={[font({ size: 18, weight: 'bold' }), monospacedDigit(), ...(ink ? [foregroundStyle(ink)] : [])]}>{p.count}</Text>
        : <Image systemName="moon.fill" size={16} {...(ink ? { color: ink } : {})} />}
    </ZStack>
  );

  // The Lock Screen draws in one ink of its own, so these set no colour.
  if (family === 'accessoryInline') return <Text modifiers={[widgetURL(p.url)]}>{`${p.title}, ${p.detail}`}</Text>;
  if (family === 'accessoryCircular')
    return (
      <ZStack modifiers={[containerBackground('clear', 'widget'), widgetURL(p.url), accessibilityElement('ignore'), accessibilityLabel(said)]}>
        <AccessoryWidgetBackground />
        {ring(null)}
      </ZStack>
    );
  if (family === 'accessoryRectangular')
    return (
      <VStack alignment="leading" spacing={2} modifiers={[containerBackground('clear', 'widget'), widgetURL(p.url), accessibilityElement('ignore'), accessibilityLabel(said), frame({ maxWidth: 400, alignment: 'leading' })]}>
        <Text modifiers={[font({ textStyle: 'headline' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.title}</Text>
        <HStack>
          <Text modifiers={[font({ textStyle: 'caption' }), lineLimit(1), minimumScaleFactor(0.8), frame({ maxWidth: 400, alignment: 'leading' })]}>{p.detail}</Text>
          <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), monospacedDigit()]}>{p.count}</Text>
        </HStack>
        {p.count ? <Gauge value={p.heat} modifiers={[gaugeStyle('linearCapacity')]} /> : null}
      </VStack>
    );

  const next = (
    <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: 400, maxHeight: 400, alignment: 'leading' })]}>
      {ring(p.ink)}
      <Spacer minLength={4} />
      <Text modifiers={[font({ textStyle: 'caption', weight: 'semibold' }), foregroundStyle(p.ink2)]}>{p.over}</Text>
      <Text modifiers={[font({ textStyle: 'headline', weight: 'bold' }), foregroundStyle(p.ink), lineLimit(2), minimumScaleFactor(0.75)]}>{p.title}</Text>
      <Text modifiers={[font({ textStyle: 'footnote' }), foregroundStyle(p.ink2), lineLimit(1), minimumScaleFactor(0.8)]}>{p.detail}</Text>
    </VStack>
  );
  const face = [
    containerBackground({ type: 'linearGradient', colors: p.face, startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, 'widget'),
    widgetURL(p.url), accessibilityElement('ignore'),
    accessibilityLabel(family === 'systemMedium' ? `${said}. ${p.list.map(q => `${q.name}, ${q.amount}${q.done ? ', done' : ''}`).join('. ')}` : said),
  ];
  if (family !== 'systemMedium' || !p.list.length) return <HStack modifiers={face}>{next}</HStack>;
  return (
    <HStack spacing={18} modifiers={face}>
      {next}
      <VStack alignment="leading" spacing={7} modifiers={[frame({ maxWidth: 400, alignment: 'leading' })]}>
        {p.list.map(q => (
          <HStack key={q.name} spacing={8}>
            <Image systemName={q.done ? 'checkmark.square.fill' : 'square'} size={15} color={q.done ? p.ink : p.ink2} />
            <VStack alignment="leading" spacing={0}>
              <Text modifiers={[font({ textStyle: 'footnote', weight: 'semibold' }), foregroundStyle(p.ink), lineLimit(1), minimumScaleFactor(0.75)]}>{q.name}</Text>
              <Text modifiers={[font({ textStyle: 'caption2' }), foregroundStyle(p.ink2), lineLimit(1)]}>{q.amount}</Text>
            </VStack>
          </HStack>
        ))}
      </VStack>
    </HStack>
  );
}

export default createWidget('TodayQuest', TodayQuest, NO_GLANCE);
