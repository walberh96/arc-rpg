// Two things Android's widget needs and expo-widgets does not write. Android draws a widget again only when the app says
// so: once an hour is enough for it to turn to the next day's quests by itself. And its picture in the list of widgets.
// It is listed before expo-widgets in app.json because the last plugin listed is the first one to write.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

module.exports = config => withDangerousMod(config, ['android', async c => {
  const res = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res'), dir = path.join(res, 'xml');
  for (const file of fs.readdirSync(dir).map(f => path.join(dir, f))) {
    const xml = fs.readFileSync(file, 'utf8');
    if (!xml.includes('<appwidget-provider')) continue;
    if (!xml.includes('updatePeriodMillis="0"')) throw new Error(`android-widget: ${file} no longer says updatePeriodMillis="0"`);
    fs.writeFileSync(file, xml.replace('updatePeriodMillis="0"', 'updatePeriodMillis="3600000"\n    android:previewImage="@drawable/widget_preview"'));
  }
  fs.mkdirSync(path.join(res, 'drawable-nodpi'), { recursive: true });
  fs.copyFileSync(path.join(c.modRequest.projectRoot, 'assets/widget-preview.png'), path.join(res, 'drawable-nodpi/widget_preview.png'));
  return c;
}]);
