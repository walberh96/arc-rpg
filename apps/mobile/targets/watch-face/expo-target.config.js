// Rankborn on the watch face and in the Smart Stack.
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = config => ({
  type: 'watch-widget',
  name: 'RankbornFace',
  displayName: 'Rankborn',
  bundleIdentifier: '.watch.face',
  deploymentTarget: '11.0',
  colors: { $accent: '#3f7bff', $widgetBackground: '#0b1326' },
  // The day it draws is kept by the watch app, and without the group it reads nothing.
  entitlements: { 'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'] },
});
