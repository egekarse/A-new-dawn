/** The wallet as it is saved, and the few things that change it. */
import { useEffect, useState } from 'react';
import { dayKey } from '../days';
import { demoOn } from '../demo';
import { getData, saveNow, update, useStore } from '../store';
import { adDue, adShown, addLives, canSpend, finished, grant, grown, lifeAd, MAX_LIVES, regain, spendLife, watched, type Gift, type Wallet } from './rules';

const change = (f: (w: Wallet) => Wallet) => update((d) => ({ wallet: f(d.wallet) }));

export const wallet = {
  /** Pays for a failed level or a fresh start. False when there is no life left. */
  spend(): boolean {
    if (!canSpend(getData().wallet, Date.now())) return false;
    change((w) => spendLife(w, Date.now()));
    return true;
  },
  addHints: (n: number) => change((w) => ({ ...w, hints: Math.max(0, w.hints + n) })),
  lifeAd: () => change((w) => lifeAd(w, Date.now())),
  gift: (g: Gift) => change((w) => ({ ...addLives(w, g.lives, Date.now()), hints: w.hints + g.hints })),
  watched: () => change((w) => watched(w, dayKey(), Date.now())),
  finished: (levels?: number) => change((w) => finished(w, levels)),
  adDue: () => !demoOn() && adDue(getData().wallet, dayKey(), Date.now()),
  adShown: () => change((w) => adShown(w, dayKey(), Date.now())),
  /** Resolves once the purchase is safely on the device. Only then may the store be told that it was delivered. */
  grant(id: string, receipt: string) {
    change((w) => grant(w, id, receipt, Date.now()));
    return saveNow();
  },
  /** The same for a purchase that was handed out before. */
  regain(id: string, receipt: string) {
    change((w) => regain(w, id, receipt));
    return saveNow();
  },
};

/** A life that began to grow in the future, because the clock was set back since, would not come until then. Its wait begins now. */
const heal = (w: Wallet, now: number) => void (w.lives < MAX_LIVES && now < w.since && change((v) => grown(v, now)));

/** The wallet and the time, ticking each second while something counts down. */
export function useWallet(): { w: Wallet; now: number } {
  const w = useStore((d) => d.wallet);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => {
      heal(getData().wallet, Date.now());
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return { w, now: Math.max(now, 0) };
}
