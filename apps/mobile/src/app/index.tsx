import { fromScale, questGoal } from '@arc-rpg/rules';
import { StyleSheet, Text, View } from 'react-native';

// A first screen that only proves the wiring: the app renders and reads the shared rules.
export default function Today() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Arc RPG</Text>
      <Text style={styles.line}>
        Strength 6 is {fromScale('str', 6)} push-ups in one go, so today's quest is {questGoal('str', 6)} push-ups.
      </Text>
    </View>
  );
}

// Colours from docs/design/arc-rpg.css: ink and ink-2.
const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 12, padding: 24 },
  title: { color: '#edf3ff', fontSize: 40, fontWeight: '800' },
  line: { color: '#aabbd9', fontSize: 16, lineHeight: 23 },
});
