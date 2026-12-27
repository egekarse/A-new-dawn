/** The phone's side of the shop and of the ads, with a made-up store and made-up ads behind it. */
import { beforeEach, expect, it, vi } from 'vitest';

type P = { id: string; productId: string; purchaseToken?: string; purchaseState: string; isAcknowledgedAndroid?: boolean };
const store = vi.hoisted(() => ({ os: 'android', owned: [] as unknown[], pending: [] as unknown[], finished: [] as string[], finish: async (_: string) => {}, request: async () => {}, bought: [] as ((p: unknown) => void)[], error: [] as ((e: unknown) => void)[] }));
vi.mock('react-native', () => ({ Platform: { get OS() { return store.os; } } }));
vi.mock('react', () => ({ useEffect: () => {}, useState: () => [0, () => {}], useSyncExternalStore: () => null }));
vi.mock('expo', () => ({ requireOptionalNativeModule: () => ({ off: async () => void ad.steps.push('id off'), track: async (ask: boolean) => (ad.steps.push(ask ? 'track?' : 'no track'), ask && ad.yes) }) }));
vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));
vi.mock('expo-localization', () => ({ getLocales: () => [], getCalendars: () => [] }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => null, setItem: async () => {} } }));
vi.mock('expo-iap', () => ({
  initConnection: async () => true,
  fetchProducts: async () => [],
  getAvailablePurchases: async () => store.owned,
  getPendingTransactionsIOS: async () => store.pending,
  finishTransaction: async ({ purchase, isConsumable }: { purchase: P; isConsumable: boolean }) => {
    await store.finish(purchase.id);
    store.finished.push(`${purchase.id} ${isConsumable ? 'used up' : 'kept'}`);
  },
  purchaseUpdatedListener: (f: (p: unknown) => void) => void store.bought.push(f),
  purchaseErrorListener: (f: (e: unknown) => void) => void store.error.push(f),
  requestPurchase: () => store.request(),
}));

const ad = vi.hoisted(() => ({ shown: [] as string[], load: true, quiet: [] as boolean[], steps: [] as string[], made: [] as { kind: string; say(t: string): void }[], may: true, form: () => {}, formFails: false, law: false, purposes: '', yes: false, plain: [] as boolean[] }));
vi.mock('../music', () => ({ music: { ad: (yes: boolean) => void ad.quiet.push(yes) } }));
vi.mock('react-native-google-mobile-ads', () => {
  class Ad {
    on = new Map<string, (() => void)[]>();
    constructor(public kind: string) {
      ad.made.push(this);
    }
    addAdEventListener(t: string, f: () => void) {
      this.on.set(t, [...(this.on.get(t) ?? []), f]);
    }
    say(t: string) {
      this.on.get(t)?.forEach((f) => f());
    }
    load() {
      ad.steps.push('load');
      if (ad.load) this.say('loaded');
    }
    async show() {
      ad.shown.push(this.kind);
      this.say('earned');
      this.say('closed');
    }
  }
  class RewardedAd extends Ad {
    static createForAdRequest = (_: string, o: { requestNonPersonalizedAdsOnly: boolean }) => (ad.plain.push(o.requestNonPersonalizedAdsOnly), new RewardedAd('rewarded'));
  }
  class InterstitialAd extends Ad {
    static createForAdRequest = (_: string, o: { requestNonPersonalizedAdsOnly: boolean }) => (ad.plain.push(o.requestNonPersonalizedAdsOnly), new InterstitialAd('interstitial'));
  }
  return { default: () => ({ setRequestConfiguration: async () => {}, initialize: async () => void ad.steps.push('start') }), RewardedAd, InterstitialAd, AdEventType: { LOADED: 'loaded', ERROR: 'error', CLOSED: 'closed' }, RewardedAdEventType: { LOADED: 'loaded', EARNED_REWARD: 'earned' }, AdsConsent: {
      gatherConsent: async () => (ad.steps.push('ask'), { canRequestAds: ad.may }),
      getConsentInfo: async () => ({ canRequestAds: ad.may, privacyOptionsRequirementStatus: 'REQUIRED' }),
      getGdprApplies: async () => ad.law,
      getPurposeConsents: async () => ad.purposes,
      showPrivacyOptionsForm: () => new Promise<void>((done, fail) => (ad.form = () => (ad.formFails ? fail(new Error('no form')) : done()))),
    }, AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' }, MaxAdContentRating: {}, TestIds: {} };
});

const soon = () => new Promise((r) => setTimeout(r, 5));
const bought = (id: string, productId: string, more: Partial<P> = {}): P => ({ id, productId, purchaseToken: `token ${id}`, purchaseState: 'purchased', isAcknowledgedAndroid: false, ...more });
async function phone() {
  vi.resetModules();
  Object.assign(store, { bought: [], error: [], finished: [] });
  const { billing } = await import('./billing.native');
  const { getData } = await import('../store');
  billing.start();
  await soon();
  return { billing, w: () => getData().wallet };
}

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
  Object.assign(store, { os: 'android', owned: [], pending: [], finish: async () => {}, request: async () => {} });
  Object.assign(ad, { shown: [], load: true, quiet: [], steps: [], made: [], may: true, formFails: false, law: false, purposes: '', yes: false, plain: [] });
});

it('hands out what was paid for but never arrived', async () => {
  store.owned = [bought('u', 'ultimate')];
  const { w } = await phone();
  expect(w()).toMatchObject({ ultimate: true, noAds: true });
  expect(w().lives).toBeGreaterThan(5);
  expect(store.finished).toEqual(['u kept']);
});
it('brings back only what lasts on a new phone, on both systems', async () => {
  store.owned = [bought('u', 'ultimate', { isAcknowledgedAndroid: true }), bought('n', 'no_ads', { isAcknowledgedAndroid: true })];
  const a = await phone();
  expect(a.w()).toMatchObject({ ultimate: true, noAds: true, lives: 5, hints: 5, freeUntil: 0 });
  expect(store.finished).toEqual([]);
  store.os = 'ios';
  store.owned = [bought('u', 'ultimate')];
  const b = await phone();
  expect(b.w()).toMatchObject({ ultimate: true, noAds: true, lives: 5, hints: 5, freeUntil: 0 });
  store.pending = store.owned;
  expect((await phone()).w().lives).toBeGreaterThan(5);
});
it('does not let one stubborn purchase hold up the others', async () => {
  store.owned = [bought('l', 'lives_5'), bought('n', 'no_ads')];
  store.finish = async (id) => {
    if (id === 'l') throw new Error('no network');
  };
  const { billing, w } = await phone();
  expect(w().noAds).toBe(true);
  const { lives } = w();
  expect(await billing.restore()).toBe(true);
  expect(w().lives).toBe(lives);
});
it('says cancelled for a cancelled purchase, whichever answer comes first', async () => {
  store.request = () => Promise.reject({ code: 'user-cancelled' });
  const { billing } = await phone();
  expect(await billing.buy('no_ads')).toBe('cancelled');
  store.request = () => Promise.reject({ code: 'network-error' });
  expect(await billing.buy('no_ads')).toBe('failed');
});
it('brings a purchase that is already owned instead of an error', async () => {
  const { billing, w } = await phone();
  store.owned = [bought('n', 'no_ads', { isAcknowledgedAndroid: true })];
  store.request = () => Promise.reject({ code: 'already-owned' });
  expect(await billing.buy('no_ads')).toBe('done');
  expect(w().noAds).toBe(true);
});
it('reports a purchase that was handed out as done, also when the store does not answer after it', async () => {
  const { billing, w } = await phone();
  store.finish = () => Promise.reject(new Error('no network'));
  store.request = async () => store.bought.forEach((f) => f(bought('h', 'hints_5')));
  expect(await billing.buy('hints_5')).toBe('done');
  expect(w().hints).toBeGreaterThan(5);
});
it('says pending while the money is on its way, and hands nothing out', async () => {
  const { billing, w } = await phone();
  store.request = async () => store.bought.forEach((f) => f(bought('b', 'big_pack', { purchaseState: 'pending' })));
  expect(await billing.buy('big_pack')).toBe('pending');
  store.request = () => Promise.reject({ code: 'deferred-payment' });
  expect(await billing.buy('big_pack')).toBe('pending');
  expect(w()).toMatchObject({ lives: 5, hints: 5 });
});
it('does not take an older purchase that arrives meanwhile for the one that was asked for', async () => {
  const { billing, w } = await phone();
  store.request = async () => store.bought.forEach((f) => f(bought('h', 'hints_5')));
  const big = billing.buy('big_pack');
  expect(await Promise.race([big, soon().then(() => 'still waiting')])).toBe('still waiting');
  expect(w().hints).toBe(10);
  store.error.forEach((f) => f({ code: 'user-cancelled' }));
  expect(await big).toBe('cancelled');
});
it('listens once, also when Android builds the window again', async () => {
  const { billing } = await phone();
  billing.start();
  await soon();
  expect([store.bought.length, store.error.length]).toEqual([1, 1]);
});

it('never makes anyone wait for an ad between levels, also when the one at hand is too old', async () => {
  vi.resetModules();
  const { ads } = await import('./ads.native');
  ads.prepare();
  await soon();
  expect(await ads.show('interstitial')).toBe(true);
  // The music stops for it and may come back after it.
  expect(ad.quiet).toEqual([true, false]);
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 60 * 60_000);
  ad.load = false;
  const answer = await Promise.race([ads.show('interstitial'), soon().then(() => 'still waiting')]);
  clock.mockRestore();
  expect(answer).toBe(false);
  expect(ad.shown).toEqual(['interstitial']);
  expect(ad.quiet).toHaveLength(2);
});
it('does not bring up an ad for someone who has moved on', async () => {
  vi.resetModules();
  const { ads } = await import('./ads.native');
  expect(await ads.show('rewarded', () => false)).toBe(false);
  expect(ad.shown).toEqual([]);
  expect(await ads.show('rewarded', () => true)).toBe(true);
});
it('plays two ads in a row with the second one loaded meanwhile and no music in between', async () => {
  vi.resetModules();
  const { ads } = await import('./ads.native');
  expect(await ads.show('rewarded', () => true, true)).toBe(true);
  // From here on nothing more would load.
  ad.load = false;
  expect(await ads.show('rewarded', () => true)).toBe(true);
  expect(ad.shown).toEqual(['rewarded', 'rewarded']);
  expect(ad.quiet).toEqual([true, true, false]);
});
it('brings the music back when the second of two ads does not come up', async () => {
  vi.resetModules();
  const { ads } = await import('./ads.native');
  expect(await ads.show('rewarded', () => true, true)).toBe(true);
  expect(await ads.show('rewarded', () => false)).toBe(false);
  expect(ad.quiet.at(-1)).toBe(false);
});
it('turns off the own id of AdMob before the first ad is asked for, on both systems', async () => {
  for (const [os, steps] of [['ios', ['ask', 'id off', 'track?', 'start', 'load', 'load']], ['android', ['ask', 'start', 'id off', 'load', 'load']]] as const) {
    vi.resetModules();
    Object.assign(store, { os });
    Object.assign(ad, { steps: [] });
    const { ads } = await import('./ads.native');
    ads.prepare();
    await soon();
    expect(ad.steps).toEqual(steps);
  }
});
it("puts Apple's question before the first ad, but not to someone who has refused in the consent form", async () => {
  store.os = 'ios';
  for (const [law, purposes, step] of [[false, '', 'track?'], [true, '1111', 'track?'], [true, '0000', 'no track'], [true, '', 'no track']] as const) {
    vi.resetModules();
    Object.assign(ad, { steps: [], law, purposes });
    const { ads } = await import('./ads.native');
    // The ad that was asked for still comes.
    expect(await ads.show('rewarded')).toBe(true);
    expect(ad.steps.slice(0, 5)).toEqual(['ask', 'id off', step, 'start', 'load']);
  }
});
it('asks for personalised ads only on an iPhone whose player has allowed it', async () => {
  for (const [os, yes, plain] of [['ios', true, false], ['ios', false, true], ['android', true, true]] as const) {
    vi.resetModules();
    Object.assign(store, { os });
    Object.assign(ad, { yes, plain: [] });
    const { ads } = await import('./ads.native');
    ads.prepare();
    await soon();
    expect(ad.plain).toEqual([plain, plain]);
  }
});
it('goes by the new answer when the consent is taken back in the privacy choices', async () => {
  store.os = 'ios';
  Object.assign(ad, { law: true, purposes: '1', yes: true });
  const ads = await formUp();
  Object.assign(ad, { steps: [], plain: [], purposes: '0' });
  ad.form();
  await soon();
  ads.prepare();
  await soon();
  expect(ad.steps.slice(0, 4)).toEqual(['ask', 'id off', 'no track', 'start']);
  expect(ad.plain).toEqual([true, true]);
});

/** The settings, with the privacy form up. */
async function formUp() {
  vi.resetModules();
  const { ads } = await import('./ads.native');
  ads.prepare();
  await soon();
  (await ads.choices())!();
  return ads;
}
it('throws away the ads it had when the privacy choices were opened, and asks again under the new answer', async () => {
  const ads = await formUp();
  const old = ad.made.length;
  // Nothing comes over the form, and nothing is loaded behind it.
  expect(await ads.show('rewarded')).toBe(false);
  expect(await ads.show('interstitial')).toBe(false);
  ads.prepare();
  await soon();
  expect(ad.made).toHaveLength(old);
  ad.steps = [];
  ad.form();
  await soon();
  // The state of the consent is looked up before the first new ad.
  expect(ad.steps.slice(0, 2)).toEqual(['ask', 'start']);
  expect(ad.steps).toContain('load');
  expect(ad.made.length).toBeGreaterThan(old);
  expect(await ads.show('interstitial')).toBe(true);
});
it('asks for no ad after the player has said no in the privacy choices', async () => {
  const ads = await formUp();
  const old = ad.made.length;
  ad.may = false;
  ad.form();
  await soon();
  ads.prepare();
  await soon();
  expect(await ads.show('interstitial')).toBe(false);
  expect(await ads.show('rewarded')).toBe(false);
  expect(ad.made).toHaveLength(old);
  expect(ad.shown).toEqual([]);
});
it('does not show an ad that was still loading when the privacy choices were opened', async () => {
  vi.resetModules();
  const { ads } = await import('./ads.native');
  ad.load = false;
  const show = ads.show('rewarded');
  await soon();
  const late = ad.made.at(-1)!;
  (await ads.choices())!();
  late.say('loaded');
  ad.form();
  expect(await show).toBe(false);
  expect(ad.shown).toEqual([]);
});
it('opens the privacy choices once at a time and goes on when the form fails', async () => {
  const ads = await formUp();
  const first = ad.form;
  (await ads.choices())!();
  expect(ad.form).toBe(first);
  ad.formFails = true;
  ad.form();
  await soon();
  ads.prepare();
  await soon();
  expect(await ads.show('interstitial')).toBe(true);
});
