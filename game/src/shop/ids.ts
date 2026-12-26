/** AdMob ad units. They are public, not secret. Only a build made with STORE_BUILD=1 uses them (see app.config.js), all others show Google's test ads. */
export const AD_UNITS = {
  android: { rewarded: 'ca-app-pub-6304205947697272/1257874093', interstitial: 'ca-app-pub-6304205947697272/7715471239' },
  ios: { rewarded: 'ca-app-pub-6304205947697272/7523899546', interstitial: 'ca-app-pub-6304205947697272/7440139067' },
};
/** The test shop hands everything out for free. The browser always has it, phones only in builds made with EXPO_PUBLIC_TEST_SHOP=1. */
export const TEST_SHOP = process.env.EXPO_PUBLIC_TEST_SHOP === '1';
