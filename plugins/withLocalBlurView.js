const fs = require("fs");
const path = require("path");
const { withProjectBuildGradle, withSettingsGradle } = require("expo/config-plugins");

// Android: expo-blur's BlurView from vendor/blurview instead of JitPack, the
// only place that publishes it, which fails builds when it's busy (429).
const MODULE = "com.github.Dimezis:BlurView";
const VERSION = "version-3.1.0";

const SETTINGS = `
include ':blurview'
project(':blurview').projectDir = new File(rootDir, '../vendor/blurview')
`;

const SUBSTITUTE = `
allprojects {
  configurations.configureEach {
    resolutionStrategy.dependencySubstitution {
      substitute module('${MODULE}') using project(':blurview')
    }
  }
}
`;

const append = (contents, block) => (contents.includes(block) ? contents : contents + block);

function checkVersion(projectRoot) {
  const gradle = path.join(path.dirname(require.resolve("expo-blur/package.json", { paths: [projectRoot] })), "android/build.gradle");
  if (!fs.readFileSync(gradle, "utf8").includes(`${MODULE}:${VERSION}`)) {
    throw new Error(`expo-blur no longer uses BlurView ${VERSION}: update vendor/blurview (see its README).`);
  }
}

module.exports = (config) => {
  config = withSettingsGradle(config, (c) => {
    checkVersion(c.modRequest.projectRoot);
    c.modResults.contents = append(c.modResults.contents, SETTINGS);
    return c;
  });
  return withProjectBuildGradle(config, (c) => {
    c.modResults.contents = append(c.modResults.contents, SUBSTITUTE);
    return c;
  });
};
