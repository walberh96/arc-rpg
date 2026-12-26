// The Apple Watch app. What it does and what it leaves to the phone: docs/concept.md, "On the wrist".
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = config => ({
  type: 'watch',
  name: 'RankbornWatch',
  displayName: 'Rankborn',
  bundleIdentifier: '.watch',
  icon: '../../assets/icon.png',
  deploymentTarget: '11.0',
  colors: { $accent: '#3f7bff' },
  entitlements: { 'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'] },
});
