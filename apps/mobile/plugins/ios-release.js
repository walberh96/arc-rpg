// What an iPhone release needs and the libraries' own plugins leave wrong. It runs once they have all written the project.
const { copyFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { IOSConfig, withFinalizedMod } = require('expo/config-plugins');

const WIDGET = 'ExpoWidgetsTarget', MANIFEST = 'PrivacyInfo.xcprivacy';

module.exports = config => withFinalizedMod(config, ['ios', c => {
  const { projectName, projectRoot, platformProjectRoot } = c.modRequest, project = IOSConfig.XcodeUtils.getPbxproj(projectRoot);

  // The development app's permission text ("Expo Dev Launcher uses the local network…") must not ship. The step that takes it
  // out runs before the widget and the watch app are put inside, and Xcode writes that text after them: it found no file.
  // Last, and told which file it reads, it does.
  const { buildPhases } = project.pbxNativeTargetSection()[project.findTargetKey(projectName)];
  const at = buildPhases.findIndex(p => p.comment.includes('Strip Local Network Keys'));
  if (at < 0) throw new Error("ios-release: expo-dev-launcher's step that strips the local network keys is not there");
  buildPhases.push(...buildPhases.splice(at, 1));
  project.hash.project.objects.PBXShellScriptBuildPhase[buildPhases.at(-1).value].inputPaths = ['"$(TARGET_BUILD_DIR)/$(INFOPLIST_PATH)"'];

  // expo-widgets asks for no optimisation in a release too, and Xcode then ships the widget as a debug library.
  const { buildConfigurations } = project.pbxXCConfigurationList()[project.pbxTargetByName(WIDGET).buildConfigurationList];
  const release = buildConfigurations.find(b => b.comment === 'Release').value;
  project.pbxXCBuildConfigurationSection()[release].buildSettings.SWIFT_OPTIMIZATION_LEVEL = '"-O"';

  // Apple reads a privacy manifest in every extension. The widget says the same as the watch's face.
  const targetUuid = project.findTargetKey(WIDGET);
  copyFileSync(join(projectRoot, 'targets/watch-face', MANIFEST), join(platformProjectRoot, WIDGET, MANIFEST));
  if (!project.buildPhase('Resources', targetUuid)) project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', targetUuid);
  IOSConfig.XcodeUtils.addResourceFileToGroup({ filepath: MANIFEST, groupName: WIDGET, project, isBuildFile: true, targetUuid });

  writeFileSync(project.filepath, project.writeSync());
  return c;
}]);
