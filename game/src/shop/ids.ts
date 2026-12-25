/**
 * AdMob ad units. They are public, not secret. While one is empty, Google's test ads are shown, which earn nothing.
 * The two app ids are in app.config.js.
 */
export const AD_UNITS = {
  android: { rewarded: '', interstitial: '' },
  ios: { rewarded: '', interstitial: '' },
};
/** The test shop hands everything out for free. The browser always has it, phones only in builds made with EXPO_PUBLIC_TEST_SHOP=1. */
export const TEST_SHOP = process.env.EXPO_PUBLIC_TEST_SHOP === '1';
