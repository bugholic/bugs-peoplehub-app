/**
 * Extends app.json. Release builds take their version from the git tag (CI sets APP_VERSION
 * from `v1.2.3`); the Android versionCode is derived from it so every release installs over
 * the previous one: 1.2.3 -> 10203 (major * 10000 + minor * 100 + patch).
 * Without APP_VERSION, app.json's `version` is used.
 */
function versionCode(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`APP_VERSION must be MAJOR.MINOR.PATCH, got "${version}"`);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (minor > 99 || patch > 99) throw new Error(`minor and patch must be 0-99, got "${version}"`);
  return major * 10000 + minor * 100 + patch;
}

module.exports = ({ config }) => {
  const version = process.env.APP_VERSION || config.version;
  return {
    ...config,
    version,
    android: { ...config.android, versionCode: versionCode(version) },
    // with-widget-punch must come before expo-widgets: it edits a file that plugin generates.
    plugins: ['./plugins/with-widget-punch', ...(config.plugins ?? []), './plugins/with-release-signing', './plugins/with-room-keep-rules', './plugins/with-widget-drawables'],
  };
};
