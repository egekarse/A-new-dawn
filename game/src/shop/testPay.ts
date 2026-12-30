/** Stands in for the payment sheet of Google and Apple in the test shop. PayStage draws it. */
import type { ProductId } from './rules';

export type Paid = 'paid' | 'pending' | 'cancelled';
export type Paying = { id: ProductId; done: (p: Paid) => void };
let paying: Paying | null = null;
const listeners = new Set<() => void>();
const set = (p: Paying | null) => {
  paying = p;
  listeners.forEach((l) => l());
};
export const payStage = {
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  now: () => paying,
  ask: (id: ProductId) => {
    paying?.done('cancelled');
    return new Promise<Paid>((resolve) =>
      set({
        id,
        done: (p) => {
          set(null);
          resolve(p);
        },
      }),
    );
  },
};
