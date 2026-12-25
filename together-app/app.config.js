const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/** Unfolding a phone changes its size and density at once. Without this Android starts the app again in mid-game. */
const keepOnUnfold = (config) => withAndroidManifest(config, (c) => {
  const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
  const has = ($['android:configChanges'] ?? '').split('|').filter(Boolean);
  $['android:configChanges'] = [...new Set([...has, 'smallestScreenSize', 'density'])].join('|');
  return c;
});

// The shipped app has no internet permission at all. While developing, the app has to fetch its
// code from the computer, so `npm run android` sets IKILIM_DEV and keeps it.
module.exports = ({ config }) => {
  if (process.env.IKILIM_DEV) {
    config.android.blockedPermissions = config.android.blockedPermissions.filter((p) => p !== 'android.permission.INTERNET');
  }
  return keepOnUnfold(config);
};
