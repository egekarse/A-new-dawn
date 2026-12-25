/** Stand-in ads: AdStage draws them. ads.native.ts shows real ones. */
export type AdKind = 'rewarded' | 'interstitial';
export type Ads = {
  /** Loads ads ahead of time. */
  prepare: () => void;
  /** Resolves when the ad is closed. True when it was watched to the end, false when it was not or when there was none. */
  show: (kind: AdKind) => Promise<boolean>;
  /** Opens the consent choices. null where the law asks for none. */
  choices: () => Promise<(() => void) | null>;
};

export type Playing = { kind: AdKind; done: (watched: boolean) => void };
let playing: Playing | null = null;
const listeners = new Set<() => void>();
const set = (p: Playing | null) => {
  playing = p;
  listeners.forEach((l) => l());
};
export const stage = {
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  now: () => playing,
};

export const testAds: Ads = {
  prepare: () => {},
  show: (kind) =>
    new Promise((resolve) =>
      set({
        kind,
        done: (ok) => {
          set(null);
          resolve(ok);
        },
      }),
    ),
  choices: async () => null,
};
