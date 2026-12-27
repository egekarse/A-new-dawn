/** AdMob. Ads go by what people do elsewhere only on an iPhone whose player has allowed it. The consent form appears only where the law wants it. On an iPhone Apple's tracking question comes after it, before the first ad: AdMob uses the phone's ids for ads, and Apple counts that as tracking. Whoever says no gets limited ads and the same game. */
import { type NativeModule, requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import mobileAds, { AdEventType, AdsConsent, AdsConsentDebugGeography, AdsConsentPrivacyOptionsRequirementStatus, InterstitialAd, MaxAdContentRating, RewardedAd, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';
import { music } from '../music';
import type { AdKind, Ads } from './testAds';
import { AD_UNITS, TEST_SHOP } from './ids';

const units = AD_UNITS[Platform.OS === 'ios' ? 'ios' : 'android'];
const live = !__DEV__ && !TEST_SHOP && Constants.expoConfig?.extra?.liveAds === true;
const unit = (kind: AdKind) => (live && units[kind]) || (kind === 'rewarded' ? TestIds.REWARDED : TestIds.INTERSTITIAL);
/** Whether the player has allowed tracking. Never on Android, where nobody is asked. */
let tracked = false;
const options = () => ({ requestNonPersonalizedAdsOnly: !tracked });
/** How long a player waits for an ad they asked for. */
const PATIENCE = 8000;

type Slot = { ad: RewardedAd | InterstitialAd; at: number; loaded: boolean };
const slots: Partial<Record<AdKind, Slot>> = {};
/** The second of two ads in a row, loaded while the first one plays. */
let spare: Slot | null = null;
/** AdMob ads go stale after an hour. */
const fresh = (s?: Slot) => !!s && Date.now() - s.at < 55 * 60_000;

/** Both kinds of ad take the same listener, but TypeScript cannot see that through the union. */
const on = (ad: RewardedAd | InterstitialAd, type: AdEventType, f: () => void) => (ad as InterstitialAd).addAdEventListener(type, f);

/** Our own module. off: AdMob makes up an id for each player of our apps unless it is told not to. track, only on iPhones: puts Apple's question if it was never answered, and switches AdMob to limited ads, which use no ids, for everyone who has not said yes. With false it does not ask and takes it for a no. */
const ownId = requireOptionalNativeModule<NativeModule & { off(): Promise<void>; track(ask: boolean): Promise<boolean> }>('AdId');

/** Whoever has already refused storage on the phone in the consent form is not asked again by Apple. */
const refused = async () => (await AdsConsent.getGdprApplies()) && !(await AdsConsent.getPurposeConsents()).startsWith('1');

/** Pretends to be in Europe, where the consent form has to come up. */
let abroad = false;

let started: Promise<boolean> | null = null;
function start(): Promise<boolean> {
  if (started) return started;
  const mine: Promise<boolean> = (async () => {
    // Without a network this fails; the choice from last time still counts.
    const info = await AdsConsent.gatherConsent(abroad ? { debugGeography: AdsConsentDebugGeography.EEA, forceTesting: true } : undefined).catch(() => AdsConsent.getConsentInfo());
    if (!info.canRequestAds) return false;
    await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG });
    // An iPhone takes this at any time, and the start already talks to Google. Android refuses it before the start.
    if (Platform.OS === 'ios') {
      await ownId?.off();
      tracked = (await ownId?.track(!(await refused().catch(() => false)))) === true;
    }
    await mobileAds().initialize();
    if (Platform.OS === 'android') await ownId?.off().catch(() => {});
    return true;
  })()
    .catch(() => false)
    .then((ok) => {
      if (!ok && started === mine) started = null;
      return ok;
    });
  return (started = mine);
}

/** The privacy form while it is up. No ad comes over it and none is asked for. */
let form: Promise<void> | null = null;
/** Goes up with every answer that may have changed. Whatever began under an older one counts for nothing. */
let answer = 0;

/** Throws away every ad that was asked for under the old answer, also one that is still on its way, and asks Google anew before the next. */
function forget() {
  answer++;
  started = null;
  spare = null;
  delete slots.rewarded;
  delete slots.interstitial;
}

/** Whether ads may be asked for under the answer that counts now. */
async function allowed(): Promise<boolean> {
  for (;;) {
    if (form) await form;
    const mine = answer;
    const ok = await start();
    if (!form && mine === answer) return ok;
  }
}

function load(kind: AdKind): Slot {
  const old = slots[kind];
  if (old && fresh(old)) return old;
  return (slots[kind] = request(kind));
}

function request(kind: AdKind): Slot {
  const ad = kind === 'rewarded' ? RewardedAd.createForAdRequest(unit(kind), options()) : InterstitialAd.createForAdRequest(unit(kind), options());
  const slot: Slot = { ad, at: Date.now(), loaded: false };
  const ready = () => (slot.loaded = true);
  if (ad instanceof RewardedAd) ad.addAdEventListener(RewardedAdEventType.LOADED, ready);
  else ad.addAdEventListener(AdEventType.LOADED, ready);
  on(ad, AdEventType.ERROR, () => {
    if (slots[kind] === slot) delete slots[kind];
    if (spare === slot) spare = null;
  });
  ad.load();
  return slot;
}

async function loadedIn(slot: Slot, ms: number, kind: AdKind) {
  for (const end = Date.now() + ms; !slot.loaded && slots[kind] === slot && Date.now() < end; ) await new Promise((r) => setTimeout(r, 150));
  return slot.loaded && slots[kind] === slot;
}

export const ads: Ads = {
  prepare: () => void allowed().then((ok) => ok && (load('rewarded'), load('interstitial'))),
  show: async (kind, wanted = () => true, more = false) => {
    // An ad between levels never makes anyone wait: it shows when it is ready or not at all. One that went stale is not ready.
    if (form) return music.ad(false), false;
    if (kind === 'interstitial' && !(slots.interstitial?.loaded && fresh(slots.interstitial))) return ads.prepare(), false;
    const slot = (await allowed()) && load(kind);
    // The ad before this one may have left the music off.
    if (!slot || !(await loadedIn(slot, PATIENCE, kind)) || !wanted()) return music.ad(false), false;
    const mine = answer;
    return new Promise<boolean>((resolve) => {
      let earned = kind === 'interstitial';
      const end = (ok: boolean) => {
        if (!(more && ok)) music.ad(false);
        if (slots[kind] === slot) delete slots[kind];
        if (more && spare) slots[kind] = spare;
        spare = null;
        if (mine === answer) load(kind);
        // The phone needs a moment to put one ad away before it can bring up the next.
        if (more && ok) setTimeout(() => resolve(ok), 400);
        else resolve(ok);
      };
      if (slot.ad instanceof RewardedAd) slot.ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => (earned = true));
      on(slot.ad, AdEventType.CLOSED, () => end(earned));
      music.ad(true);
      if (more) spare = request(kind);
      slot.ad.show().catch(() => end(false));
    });
  },
  choices: async () => {
    const info = await AdsConsent.getConsentInfo().catch(() => null);
    if (info?.privacyOptionsRequirementStatus !== AdsConsentPrivacyOptionsRequirementStatus.REQUIRED) return null;
    return () => {
      if (form) return;
      // Before the form, so that nothing old can come up beside it, and after it, because the answer may be a new one.
      forget();
      form = AdsConsent.showPrivacyOptionsForm()
        .catch(() => {})
        .then(() => {
          form = null;
          forget();
        });
    };
  },
  europe: async () => {
    abroad = true;
    // Forgets an earlier answer, so that the form comes up again.
    await AdsConsent.reset();
    forget();
    await allowed();
  },
};
