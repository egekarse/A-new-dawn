const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/** Google's public test ids. Put the ids of your own AdMob apps here; they are not secret. */
const TEST_PUBLISHER = '3940256099942544';
const ADMOB_APP = { android: `ca-app-pub-${TEST_PUBLISHER}~3347511713`, ios: `ca-app-pub-${TEST_PUBLISHER}~1458002511` };

/** Unfolding a phone changes its smallest width and density. Without this Android would restart the screen in mid-game. */
const keepOnUnfold = (config) =>
  withAndroidManifest(config, (c) => {
    const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    const has = ($['android:configChanges'] ?? '').split('|').filter(Boolean);
    $['android:configChanges'] = [...new Set([...has, 'smallestScreenSize', 'density'])].join('|');
    return c;
  });

module.exports = ({ config }) => {
  if (process.env.STORE_BUILD === '1') {
    if (Object.values(ADMOB_APP).some((id) => id.includes(TEST_PUBLISHER))) throw new Error('Set the AdMob app ids in app.config.js and the ad units in src/shop/ids.ts before a store build.');
    if (process.env.EXPO_PUBLIC_TEST_SHOP === '1') throw new Error('A store build cannot have the test shop.');
  }
  config.plugins.push('expo-iap', ['react-native-google-mobile-ads', { androidAppId: ADMOB_APP.android, iosAppId: ADMOB_APP.ios, delayAppMeasurementInit: true }]);
  // The ad library opens a Room database at start and finds its class by name. The shrinker removes that constructor, and the app dies.
  config.plugins.push(['expo-build-properties', { android: { extraProguardRules: '-keep class * extends androidx.room.RoomDatabase { <init>(); }' } }]);
  return keepOnUnfold(config);
};
