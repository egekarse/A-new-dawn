const { AndroidConfig, withAndroidManifest, withStringsXml } = require('expo/config-plugins');

/** One switch for a build that goes to a store. Everything else shows Google's test ads, because taps on live ads by ourselves can cost the AdMob account. */
const STORE = process.env.STORE_BUILD === '1';
/** AdMob app ids. They are not secret. The ad units are in src/shop/ids.ts. */
const ADMOB_APP = STORE
  ? { android: 'ca-app-pub-6304205947697272~4769743697', ios: 'ca-app-pub-6304205947697272~6226983959' }
  : { android: 'ca-app-pub-3940256099942544~3347511713', ios: 'ca-app-pub-3940256099942544~1458002511' };

/** The project id from the Play Console, under Play Games Services. Not secret. Empty: Android saves nothing to the cloud. */
const PLAY_GAMES_ID = '977713065557';

const playGames = (config) => {
  if (!PLAY_GAMES_ID) return config;
  config = withStringsXml(config, (c) => {
    c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: 'game_services_project_id', translatable: 'false' }, _: PLAY_GAMES_ID }], c.modResults);
    return c;
  });
  return withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'com.google.android.gms.games.APP_ID', '@string/game_services_project_id');
    // Nobody is asked for a player profile at the start. The button in the settings does that.
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'com.google.android.gms.games.SUPPRESS_GAME_PROFILE_CREATION', 'true');
    return c;
  });
};

/** Unfolding a phone changes its smallest width and density. Without this Android would restart the screen in mid-game. */
const keepOnUnfold = (config) =>
  withAndroidManifest(config, (c) => {
    const { $ } = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    const has = ($['android:configChanges'] ?? '').split('|').filter(Boolean);
    $['android:configChanges'] = [...new Set([...has, 'smallestScreenSize', 'density'])].join('|');
    return c;
  });

module.exports = ({ config }) => {
  if (STORE && process.env.EXPO_PUBLIC_TEST_SHOP === '1') throw new Error('A store build cannot have the test shop.');
  config.extra = { ...config.extra, liveAds: STORE, demo: !STORE };
  config.plugins.push('expo-iap', ['react-native-google-mobile-ads', { androidAppId: ADMOB_APP.android, iosAppId: ADMOB_APP.ios, delayAppMeasurementInit: true }]);
  // Reminders are planned on the phone. There is no push server, so iOS needs no push right.
  config.plugins.push(['expo-notifications', { icon: './assets/notification-icon.png', color: '#FB593D', enableRemoteNotifications: false }]);
  // The ad library opens a Room database at start and finds its class by name. The shrinker removes that constructor, and the app dies.
  config.plugins.push(['expo-build-properties', { android: { extraProguardRules: '-keep class * extends androidx.room.RoomDatabase { <init>(); }' } }]);
  // The empty list of containers is what Xcode writes for the key-value store alone. EAS only turns iCloud on at Apple when it sees this key.
  config.ios.entitlements = {
    ...config.ios.entitlements,
    'com.apple.developer.icloud-container-identifiers': [],
    'com.apple.developer.ubiquity-kvstore-identifier': '$(TeamIdentifierPrefix)$(CFBundleIdentifier)',
  };
  return playGames(keepOnUnfold(config));
};
