/** The Ultimate pack, for the hours it is on sale. Comes up at most once for each offer, on the home screen. */
import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { fill, useStrings } from '../i18n';
import { remind } from '../remind/remind';
import { offer, useOpened } from '../shop/offer';
import { offerLeft, productOf } from '../shop/rules';
import { useWallet, wallet } from '../shop/wallet';
import { setSetting, useStore } from '../store';
import { Btn, Sheet } from './controls';
import { clock } from './clock';
import { useBuy, usePrices } from './Goods';
import type { ArtName } from './art';
import { Art } from './Icon';
import { Burst } from './Medal';
import { Presence } from './motion';
import { PackIcon } from './PackIcon';
import { Txt } from './text';
import { useTheme } from './theme';

/** One thing the pack holds. */
function Good({ art, what }: { art: ArtName; what: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: 15, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 6, gap: 6 }}>
      <Art name={art} size={36} />
      <Txt kind="small" color={t.ink} center>
        {what}
      </Txt>
    </View>
  );
}

function Pack({ onClose }: { onClose: () => void }) {
  const s = useStrings();
  const { height } = useWindowDimensions();
  const t = useTheme();
  const { w, now } = useWallet();
  const { prices } = usePrices();
  const { busy, last, buy } = useBuy();
  const p = productOf('ultimate')!;
  const left = offerLeft(w, now);
  const done = last === 'done';
  // When the time is up the offer goes, also while it is open. A purchase that has begun may finish.
  const over = left <= 0 && !busy && !done;
  useEffect(() => {
    if (over) onClose();
  }, [over, onClose]);
  return (
    <Sheet title={s.packs.ultimate} tone={t.card[5]} art={<PackIcon id="ultimate" size={height < 700 ? 108 : 156} />} onClose={onClose}>
      <Txt kind="small" center style={{ fontSize: 16, lineHeight: 22 }}>
        {s.offer}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Good art="heart" what={fill(s.nLives, { n: p.lives! })} />
        <Good art="hint" what={fill(s.nHints, { n: p.hints! })} />
        <Good art="time" what={fill(s.hours, { n: p.hours! })} />
      </View>
      {done && <Burst size={120} delay={0} />}
      <Txt center>{s.packNotes.ultimate}</Txt>
      {done ? (
        <Btn label={s.bought} icon="check" color={t.card[4]} onPress={onClose} />
      ) : (
        <>
          <Btn label={busy ? s.adLoading : `${s.offerBuy} · ${prices?.ultimate ?? ''}`} color={t.card[3]} onPress={() => buy('ultimate')} />
          <Tell />
          <Btn label={s.notNow} quiet onPress={onClose} />
          <Txt kind="small" center style={{ fontVariant: ['tabular-nums'] }}>
            {last === 'failed' ? s.buyFailed : fill(s.offerEnds, { t: clock(Math.max(0, left)) })}
          </Txt>
        </>
      )}
    </Sheet>
  );
}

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
  return <Presence>{show && <Pack onClose={() => setShow(false)} />}</Presence>;
}
