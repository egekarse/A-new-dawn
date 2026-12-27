/** What the counters show while a purchase is on its way into them. The wallet has it all at once; the counters wait for each heart to land. */
import { useSyncExternalStore } from 'react';
import { grown, type Wallet } from '../shop/rules';
import { useWallet } from '../shop/wallet';
import { getData } from '../store';

let held: Wallet | null = null;
const listeners = new Set<() => void>();
const now = () => held;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const till = {
  now,
  put(w: Wallet | null) {
    held = w;
    listeners.forEach((l) => l());
  },
  /** From here on the counters stand still. */
  hold: () => till.put(grown(getData().wallet, Date.now())),
};

/** The wallet as the counters show it. */
export function useShown(): { w: Wallet; now: number } {
  const real = useWallet();
  const w = useSyncExternalStore(subscribe, now, now);
  return w ? { ...real, w } : real;
}
