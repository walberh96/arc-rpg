// The System log: everything it issued, paid and changed, newest first.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Head, Text, type } from '../components/ui';
import { localDay } from '../lib/day';
import { useGame } from '../lib/game';
import { type LogEvent, readEvents, sayError } from '../lib/supabase';
import { C } from '../lib/theme';
import { eventText, shortDay, weekdayName } from '../lib/words';

const PAGE = 40;

export default function Log() {
  const { today } = useGame();
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [state, setState] = useState<'loading' | 'more' | 'end' | 'failed'>('loading');
  const [note, setNote] = useState('');

  const fetchMore = (have: LogEvent[]) => {
    readEvents({ before: have.at(-1)?.id, limit: PAGE }).then(
      next => { setEvents([...have, ...next]); setState(next.length < PAGE ? 'end' : 'more'); },
      e => { setNote(sayError(e)); setState('failed'); },
    );
  };
  useEffect(() => fetchMore([]), []);
  if (!today) return null;
  const more = () => { setState('loading'); fetchMore(events); };
  // What the log keeps to itself has no line of its own.
  const lines = events.flatMap(e => { const text = eventText(e, today.units); return text ? [{ ...text, id: e.id, at: new Date(e.at), day: localDay(new Date(e.at)) }] : []; });

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Head title="System log" onBack={() => router.dismissTo('/character')} />
      <FlatList data={lines} keyExtractor={x => String(x.id)} contentContainerStyle={s.content} onEndReachedThreshold={0.6} onEndReached={() => { if (state === 'more') more(); }}
        renderItem={({ item, index }) => (
          <>
            {lines[index - 1]?.day !== item.day && <Text style={[type.label, s.day]} accessibilityRole="header">{item.day === today.day ? 'Today' : `${weekdayName(item.day)}, ${shortDay(item.day)}`}</Text>}
            <View style={s.line}>
              <Text style={[type.muted, type.num, s.time]}>{item.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</Text>
              <View style={{ flex: 1, gap: 2 }}><Text style={type.body}>{item.title}</Text>{item.detail && <Text style={type.muted}>{item.detail}</Text>}</View>
            </View>
          </>
        )}
        ListFooterComponent={state === 'loading' ? <ActivityIndicator color={C.ink} style={{ padding: 24 }} />
          : state === 'failed' ? <View style={{ gap: 10, paddingVertical: 16, alignItems: 'flex-start' }}><Text style={type.alert}>{note}</Text><Btn label="Try again" small onPress={more} /></View> : undefined} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  day: { paddingTop: 22, paddingBottom: 6 },
  line: { flexDirection: 'row', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.line },
  time: { width: 64, paddingTop: 3 },
});
