// The app is dark whatever the phone is. Expo says so while the first screen is being made, which is late for Android's
// navigation bar: on a phone in light mode it stayed light. Said as the app starts, it is in time.
const { withMainApplication } = require('expo/config-plugins');

const AT = '    loadReactNative(this)\n';
module.exports = config => withMainApplication(config, c => {
  const { contents } = c.modResults;
  if (contents.includes('setDefaultNightMode')) return c;
  if (!contents.includes(AT)) throw new Error('android-dark: MainApplication no longer calls loadReactNative(this)');
  c.modResults.contents = contents.replace(AT, `    androidx.appcompat.app.AppCompatDelegate.setDefaultNightMode(androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_YES)\n${AT}`);
  return c;
});
