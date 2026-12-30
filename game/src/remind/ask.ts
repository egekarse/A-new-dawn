/** Brings up the phone's own question about notifications, with nothing of ours before it. */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { offer } from '../shop/offer';
import { wallet } from '../shop/wallet';
import { getData, setSetting, update } from '../store';
import { mayAsk } from './plan';
import { remind } from './remind';

const started = Date.now();

/** Not at the start, but when someone comes back to the menu after playing. */
export function useAskToRemind() {
  useEffect(() => {
    if (!remind.can || Date.now() - started < 60_000) return;
    const id = setTimeout(async () => {
      const d = getData();
      if (d.settings.remind || d.settings.offers || offer.coming() || wallet.giftWaits() || !mayAsk(d, d.solved.length, Date.now())) return;
      update({ asks: d.asks + 1, askedAt: Date.now() });
      if (!(await remind.ask())) return;
      setSetting('remind', true);
      // Apple wants a yes to news of offers in the game's own words. On an iPhone it is asked for on the offer itself.
      if (Platform.OS !== 'ios') setSetting('offers', true);
      remind.sync();
    }, 700);
    return () => clearTimeout(id);
  }, []);
}
