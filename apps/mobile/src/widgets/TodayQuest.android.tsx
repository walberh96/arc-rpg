// The widget on Android: the same day as the iPhone's (TodayQuest.tsx), in Android's own pieces. Android keeps no
// timeline, so it gets all the days at once and picks today's each time it is drawn, which is every hour
// (plugins/android-widget.js). It runs by itself, so it can use nothing declared outside the function.
import { Column, LinearProgressIndicator, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, fillMaxHeight, fillMaxSize, height, openURL, paddingAll, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import { type Glance, NO_GLANCE } from '../lib/glance';

function TodayQuest({ days }: { days: (Glance & { from: number })[] }) {
  'widget';
  // eslint-disable-next-line react-hooks/purity -- the hour it is drawn at is what it shows
  const now = Date.now(), p = days.filter(d => d.from <= now).at(-1) ?? days[0];
  return (
    <Row verticalAlignment="center" modifiers={[fillMaxSize(), background(p.face[1]), openURL(p.url), paddingAll(16)]}>
      <Column modifiers={[width(p.list.length ? 132 : 260), fillMaxHeight()]} verticalArrangement="center">
        {p.count ? (
          <Row verticalAlignment="center">
            <Text color={p.ink} style={{ fontSize: 22, fontWeight: 'bold' }}>{p.count}</Text>
            <Spacer modifiers={[width(10)]} />
            <LinearProgressIndicator progress={p.heat} color={p.heat < 1 ? p.colour : p.ink} trackColor={p.face[0]} modifiers={[width(80), height(8)]} />
          </Row>
        ) : null}
        <Spacer modifiers={[height(8)]} />
        <Text color={p.ink2} maxLines={1} style={{ fontSize: 13, fontWeight: 'bold' }}>{p.over}</Text>
        <Text color={p.ink} maxLines={2} style={{ fontSize: 17, fontWeight: 'bold' }}>{p.title}</Text>
        <Text color={p.ink2} maxLines={1} style={{ fontSize: 13 }}>{p.detail}</Text>
      </Column>
      {p.list.length ? <Spacer modifiers={[width(14)]} /> : null}
      <Column verticalArrangement="center" modifiers={[fillMaxHeight()]}>
        {p.list.map(q => (
          <Row key={q.name} verticalAlignment="center">
            <Text color={q.done ? p.ink : p.ink2} style={{ fontSize: 16, fontWeight: 'bold' }} modifiers={[width(22)]}>{q.done ? '✓' : '□'}</Text>
            <Column>
              <Text color={p.ink} maxLines={1} style={{ fontSize: 13, fontWeight: 'bold' }}>{q.name}</Text>
              <Text color={p.ink2} maxLines={1} style={{ fontSize: 13 }}>{q.amount}</Text>
            </Column>
          </Row>
        ))}
      </Column>
    </Row>
  );
}

export default createWidget('TodayQuest', TodayQuest, { days: [{ from: 0, ...NO_GLANCE }] });
