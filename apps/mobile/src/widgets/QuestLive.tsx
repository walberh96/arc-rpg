// A quest's timer, or the rest between two sets, on the Lock Screen and in the Dynamic Island. The clock runs there by
// itself; when it reaches its end with the app asleep, iOS marks it stale and it says what to do next.
import { HStack, Image, ProgressView, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint, clipped, fixedSize, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, multilineTextAlignment, padding, progressViewStyle, tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type QuestLiveProps = {
  /** An SF Symbol, the quest's name and the line under it, before and after the end. */
  icon: string; name: string; line: string; over: string;
  from: number; until: number;
  /** A rest counts down; a quest's time counts up. */
  down: boolean;
  colour: string; back: string; ink: string; ink2: string;
};

function QuestLive(p: QuestLiveProps, env: LiveActivityEnvironment) {
  'widget';
  const range = { lower: new Date(p.from), upper: new Date(p.until) };
  const time = (size: number, width: number) => env.isStale
    ? <Image systemName="checkmark" size={size * 0.7} color={p.colour} />
    : <Text timerInterval={range} countsDown={p.down}
        modifiers={[font({ size, weight: 'bold' }), monospacedDigit(), foregroundStyle(p.ink), multilineTextAlignment('trailing'), frame({ width, alignment: 'trailing' })]} />;
  const words = (
    // Its height is fixed: iOS measures the banner squeezed, and the text would shrink to fit.
    <VStack alignment="leading" spacing={2} modifiers={[fixedSize({ horizontal: false, vertical: true }), frame({ maxWidth: 400, alignment: 'leading' })]}>
      <Text modifiers={[font({ textStyle: 'headline', weight: 'bold' }), foregroundStyle(p.ink), lineLimit(1), minimumScaleFactor(0.75)]}>{env.isStale && p.down ? 'The rest is over' : p.name}</Text>
      <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(p.ink2), lineLimit(1), minimumScaleFactor(0.75)]}>{env.isStale ? p.over : p.line}</Text>
    </VStack>
  );
  const bar = env.isStale
    ? <ProgressView value={p.down ? 0 : 1} modifiers={[progressViewStyle('linear'), tint(p.colour)]} />
    // The system writes the time under a bar that runs by itself, and there is no way to leave it out: it is cut away.
    : <ProgressView timerInterval={range} countsDown={p.down} modifiers={[progressViewStyle('linear'), tint(p.colour), frame({ height: 5, alignment: 'top' }), clipped()]} />;
  return {
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 16 }), activityBackgroundTint(p.back)]}>
        <HStack spacing={12}>
          <Image systemName={p.icon as 'timer'} size={24} color={p.colour} />
          {words}
          {time(34, 110)}
        </HStack>
        {bar}
      </VStack>
    ),
    compactLeading: <Image systemName={p.icon as 'timer'} size={15} color={p.colour} />,
    compactTrailing: time(15, 48),
    minimal: <Image systemName={p.icon as 'timer'} size={14} color={p.colour} />,
    expandedLeading: <Image systemName={p.icon as 'timer'} size={26} color={p.colour} modifiers={[padding({ leading: 6, top: 6 })]} />,
    expandedCenter: words,
    expandedTrailing: time(24, 78),
    expandedBottom: <VStack modifiers={[padding({ horizontal: 6, top: 4 })]}>{bar}</VStack>,
  };
}

export default createLiveActivity('QuestLive', QuestLive);
