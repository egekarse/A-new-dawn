/** Notices when the game is really opened, and not just picked up again, because only then may the Ultimate offer come up. */
import { useSyncExternalStore } from 'react';
import { getData, update } from '../store';
import { billing } from './billing';
import { AWAY_MS, offerDue, startOffer } from './rules';

/** When this visit began. 0: nothing to show. */
let opened = 0;
/** The visit that has already been looked at. */
let taken = 0;
/** Before the save is read there is nothing to go by, and writing would overwrite it. */
let ready = false;
let coming = false;
let asked = false;
const listeners = new Set<() => void>();
const set = (at: number) => {
  opened = at;
  listeners.forEach((l) => l());
};
const change = (w: Partial<ReturnType<typeof getData>['wallet']>) => update((d) => ({ wallet: { ...d.wallet, ...w } }));

export const offer = {
  /** The save has been read. */
  begun() {
    ready = true;
    offer.open();
  },
  /** The game came to the front. */
  open() {
    if (!ready) return;
    const now = Date.now();
    const { born, seen } = getData().wallet;
    if (!born) change({ born: now });
    else if (Math.abs(now - seen) >= AWAY_MS) set(now);
    change({ seen: now });
  },
  /** The game went to the back. */
  leave() {
    if (!ready) return;
    change({ seen: Date.now() });
    set(0);
  },
  /** Today's gift was shown first. The offer has its turn now. */
  next() {
    if (opened && opened !== taken) set(Date.now());
  },
  /** For the test shop: has the offer come up now. */
  preview() {
    asked = true;
    set(Date.now());
  },
  /** Whether this visit begins with the offer. Answers once for each visit. The store has to answer first, or the hours would run without a way to buy. */
  async due(): Promise<boolean> {
    if (!opened || opened === taken) return false;
    taken = opened;
    coming = false;
    // A player who has gone on to something else is not called back.
    if (Date.now() - opened > 8000) return false;
    const force = asked;
    asked = false;
    const now = Date.now();
    if (!force && !offerDue(getData().wallet, getData().solved.length, now)) return false;
    coming = true;
    return !!(await billing.prices())?.ultimate;
  },
  /** This visit begins with the offer, or did a moment ago. */
  coming: () => coming && Date.now() - taken < 60_000,
  start: () => update((d) => ({ wallet: startOffer(d.wallet, Date.now()) })),
};

export const useOpened = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => opened,
    () => opened,
  );
