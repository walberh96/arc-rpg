import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../components/ui';
import { C } from '../../lib/theme';

// The section the app opens on: without it the router takes the first by name.
export const unstable_settings = { anchor: 'today' };

export default function TabsLayout() {
  return (
    <Tabs backBehavior="initialRoute" screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.surface } }}
      tabBar={({ state, navigateToTab }) => <TabBar names={state.routes.map(r => r.name[0].toUpperCase() + r.name.slice(1))} on={state.index} onPick={i => navigateToTab(state.routes[i].key)} />}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="character" />
      <Tabs.Screen name="body" />
    </Tabs>
  );
}
