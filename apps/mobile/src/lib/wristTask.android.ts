// What the watch asks when this app is closed: Android runs this task and no screen. With the app open it is the same.
import { AppRegistry } from 'react-native';
import { sent } from './wristLink.android';

AppRegistry.registerHeadlessTask('wrist', () => async (data: { id?: string; json: string }) => {
  const { load } = await import('./game'); // the day: it answers the watch from the moment it is read
  await sent(data);
  if ('confirm' in JSON.parse(data.json)) await load(); // one that found no signal goes again before Android puts this to sleep
});
