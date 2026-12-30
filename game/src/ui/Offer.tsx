/** The Ultimate pack, for the hours it is on sale. Comes up at most once for each offer, on the home screen. */
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useStrings } from '../i18n';
import { remind } from '../remind/remind';
import { offer, useOpened } from '../shop/offer';
import { wallet } from '../shop/wallet';
import { setSetting, useStore } from '../store';
import { Btn } from './controls';
import { Presence } from './motion';
import { PackWindow } from './PackWindow';

/** Apple lets a game send news of offers only after a yes in the game's own words, so an iPhone asks right here. */
function Tell() {
  const s = useStrings();
  const on = useStore((d) => d.settings.offers);
  const [was] = useState(on);
  if (Platform.OS !== 'ios' || !remind.can || was) return null;
  const yes = async () => {
    if (on || !(await remind.ask())) return;
    setSetting('offers', true);
    remind.sync();
  };
  return <Btn label={on ? s.offerTold : s.offerTell} icon={on ? 'check' : 'bell'} quiet onPress={yes} />;
}

export function Offer() {
  const at = useOpened();
  const [show, setShow] = useState(false);
  const close = useCallback(() => setShow(false), []);
  useEffect(() => {
    if (!at) return;
    let here = true;
    // The home screen is seen first; the offer follows.
    const id = setTimeout(async () => {
      // Today's gift goes first, and calls the offer when it is done.
      if (!here || wallet.giftWaits() || !(await offer.due()) || !here) return;
      offer.start();
      setShow(true);
    }, 900);
    return () => {
      here = false;
      clearTimeout(id);
    };
  }, [at]);
  return <Presence>{show && <PackWindow id="ultimate" onClose={close} offered extra={<Tell />} />}</Presence>;
}
