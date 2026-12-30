/** Stand-in ads: AdStage draws them. ads.native.ts shows real ones. */
import { music } from '../music';

export type AdKind = 'rewarded' | 'interstitial';
export type Ads = {
  /** Loads ads ahead of time. */
  prepare: () => void;
  /** Resolves when the ad is closed. True when it was watched to the end, false when it was not or when there was none.
      `wanted` is asked once the ad is there: by then the player may have gone on to something else. */
  show: (kind: AdKind, wanted?: () => boolean, /** Another one follows at once: it is loaded meanwhile, and the music stays off. */ more?: boolean) => Promise<boolean>;
  /** Opens the consent choices. null where the law asks for none. */
  choices: () => Promise<(() => void) | null>;
  /** Asks for the consent as if the phone were in Europe, until the game starts anew. Only for ourselves. */
  europe: () => Promise<void>;
};

export type Playing = { kind: AdKind; done: (watched: boolean) => void };
let playing: Playing | null = null;
const listeners = new Set<() => void>();
const set = (p: Playing | null) => {
  playing = p;
  music.ad(!!p);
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
  europe: async () => {},
};
