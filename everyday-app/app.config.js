const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

// Opening a foldable can change its density as well as its size. Unless the app says it copes with that,
// Android restarts the window and a half-filled form is lost.
const keepOnUnfold = (config) =>
  withAndroidManifest(config, (c) => {
    const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    const had = ($['android:configChanges'] || '').split('|').filter(Boolean);
    $['android:configChanges'] = [...new Set([...had, 'smallestScreenSize', 'density'])].join('|');
    return c;
  });

// Release builds cannot reach the internet at all. Development builds need it to load the app
// from your computer, so run those with KARIS_DEV=1.
module.exports = ({ config }) => {
  if (process.env.KARIS_DEV === '1')
    config.android.blockedPermissions = config.android.blockedPermissions.filter((p) => p !== 'android.permission.INTERNET' && !p.endsWith('SYSTEM_ALERT_WINDOW'));
  return keepOnUnfold(config);
};
