const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/** Unfolding a phone changes its smallest width and density. Without this Android would restart the screen in mid-game. */
const keepOnUnfold = (config) =>
  withAndroidManifest(config, (c) => {
    const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    const has = ($['android:configChanges'] ?? '').split('|').filter(Boolean);
    $['android:configChanges'] = [...new Set([...has, 'smallestScreenSize', 'density'])].join('|');
    return c;
  });

module.exports = ({ config }) => {
  // The store build ships without the internet permission, because the game never goes online.
  // Development builds need it to reach Metro.
  if (process.env.STORE_BUILD === '1') config.android.blockedPermissions.push('android.permission.INTERNET', 'android.permission.ACCESS_NETWORK_STATE');
  return keepOnUnfold(config);
};
