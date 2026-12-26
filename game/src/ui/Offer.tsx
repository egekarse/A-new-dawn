/** The Ultimate pack, for the hours it is on sale. Comes up at most once for each offer, on the home screen. */
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { fill, useStrings } from '../i18n';
import { remind } from '../remind/remind';
import { offer, useOpened } from '../shop/offer';
import { offerLeft, productOf } from '../shop/rules';
import { useWallet } from '../shop/wallet';
import { setSetting, useStore } from '../store';
import { Btn, Sheet } from './controls';
import { clock } from './clock';
import { useBuy, usePrices } from './Goods';
import { Icon, type IconName } from './Icon';
import { Burst } from './Medal';
import { Presence } from './motion';
import { PackIcon } from './PackIcon';
import { Txt } from './text';
import { edgeOf, useTheme } from './theme';

/** One thing the pack holds, on its own piece of paper. */
function Good({ icon, what, color }: { icon: IconName; what: string; color: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: edgeOf(color), paddingBottom: 4 }}>
      <View style={{ flex: 1, borderRadius: 18, backgroundColor: color, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 6, gap: 6 }}>
        <Icon name={icon} size={30} color={t.onPaper} solid={icon === 'heart'} />
        <Txt kind="button" color={t.onPaper} center style={{ fontSize: 15, lineHeight: 20 }}>
          {what}
        </Txt>
      </View>
    </View>
  );
}

function Pack({ onClose }: { onClose: () => void }) {
  const s = useStrings();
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
    <Sheet onClose={onClose}>
      <Txt kind="small" center style={{ fontSize: 16, lineHeight: 22 }}>
        {s.offer}
      </Txt>
      <View style={{ alignItems: 'center' }}>
        <PackIcon id="ultimate" size={96} />
      </View>
      <Txt kind="hero" center>
        {s.packs.ultimate}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Good icon="heart" what={fill(s.nLives, { n: p.lives! })} color={t.paper[1]!} />
        <Good icon="hint" what={fill(s.nHints, { n: p.hints! })} color={t.paper[4]!} />
        <Good icon="infinity" what={fill(s.hours, { n: p.hours! })} color={t.paper[5]!} />
      </View>
      {done && <Burst size={120} delay={0} />}
      <Txt center>{s.packNotes.ultimate}</Txt>
      {done ? (
        <Btn label={s.bought} icon="check" color={t.paper[4]} onPress={onClose} />
      ) : (
        <>
          <Btn label={busy ? s.adLoading : `${s.offerBuy} · ${prices?.ultimate ?? ''}`} color={t.paper[3]} onPress={() => buy('ultimate')} />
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
      if (!here || !(await offer.due()) || !here) return;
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
