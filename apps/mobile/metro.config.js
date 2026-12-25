// The web page is drawn with the design system's own CSS, which lives outside the app.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
config.watchFolders.push(path.resolve(__dirname, '../../docs/design'));
module.exports = config;
