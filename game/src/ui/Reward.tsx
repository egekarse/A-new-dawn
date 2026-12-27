/** The gift for opening the game, one a day. Comes up by itself on the home screen, and closing it in any way hands the gift over. */
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { feel } from '../feel';
import { fill, useStrings } from '../i18n';
import { offer } from '../shop/offer';
import { GIFTS, giftDue, giftNow, type Gift } from '../shop/rules';
import { wallet } from '../shop/wallet';
import { play } from '../sound';
import { getData, useStore } from '../store';
import { useToday } from '../useToday';
import type { ArtName } from './art';
import { Chest, CHEST_MS } from './Chest';
import { Btn, Sheet } from './controls';
import { Art, Icon } from './Icon';
import { Pop } from './juice';
import { Presence } from './motion';
import { Txt } from './text';
import { useTheme } from './theme';

const LAST = GIFTS.length;
/** How long the check on the day is seen before the window goes. */
const SEEN_MS = 750;
const CELL_H = 88;
const GAP = 8;

const artOf = (n: number): ArtName => (n === LAST ? 'fullShut' : GIFTS[n - 1]!.lives ? 'heart' : 'hint');

/** One day of the seven. */
function Day({ n, today, had }: { n: number; today: boolean; had: boolean }) {
  const s = useStrings();
  const t = useTheme();
  const g = GIFTS[n - 1]!;
  const chest = n === LAST;
  const what = chest ? '' : g.lives ? fill(g.lives === 1 ? s.plusLife : s.plusLives, { n: g.lives }) : fill(g.hints === 1 ? s.plusHint : s.plusHints, { n: g.hints });
  const face = today ? '#FFF3D0' : had ? t.done[0] : t.surface;
  return (
    <View
      accessible
      accessibilityLabel={[fill(s.giftDay, { n }), what, had ? s.giftHad : ''].filter(Boolean).join(', ')}
      style={{ flex: 1, height: CELL_H, borderRadius: 14, backgroundColor: face, borderWidth: 2.5, borderColor: today ? '#FFCD39' : face, alignItems: 'center', justifyContent: 'center', gap: 2 }}
    >
      <Txt kind="small" color={t.ink} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: 12.5, lineHeight: 16 }}>
        {fill(s.giftDay, { n })}
      </Txt>
      <Art name={artOf(n)} size={chest ? 56 : 30} />
      {!chest && (
        <Txt kind="button" color={t.ink} maxFontSizeMultiplier={1} style={{ fontSize: 14, lineHeight: 18 }}>
          {`+${g.lives || g.hints}`}
        </Txt>
      )}
      {had && (
        <Pop at={0} style={{ position: 'absolute', right: -5, bottom: -5, width: 22, height: 22, borderRadius: 11, backgroundColor: t.card[4], alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.bg }}>
          <Icon name="check" size={11} color="#FFFFFF" />
        </Pop>
      )}
    </View>
  );
}

/** One thing that came out of the chest. */
function Thing({ art, what, at }: { art: ArtName; what: string; at: number }) {
  const t = useTheme();
  return (
    <Pop at={at} style={{ flex: 1, borderRadius: 15, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 6, gap: 6 }}>
      <Art name={art} size={38} />
      <Txt kind="small" color={t.ink} center>
        {what}
      </Txt>
    </Pop>
  );
}

function Window({ day, onClose }: { day: string; onClose: () => void }) {
  const s = useStrings();
  const t = useTheme();
  const { height } = useWindowDimensions();
  /** Which day of the seven it is. Stays the same once the gift is taken. */
  const [n] = useState(() => giftNow(getData().wallet, day));
  const [got, setGot] = useState<Gift | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const chest = n === LAST;
  const take = () => {
    if (got) return onClose();
    const gift = wallet.takeGift();
    if (!gift) return onClose();
    setGot(gift);
    if (chest) return;
    play('gain');
    feel.pair();
    timer.current = setTimeout(onClose, SEEN_MS);
  };
  const big = height < 700 ? 92 : chest ? 150 : 112;
  const left = LAST - n;
  const row = (from: number, to: number) => (
    <View style={{ flex: 1, flexDirection: 'row', gap: GAP }}>
      {GIFTS.slice(from, to).map((_, i) => (
        <Day key={i} n={from + i + 1} today={from + i + 1 === n && !got} had={from + i + 1 < n + (got ? 1 : 0)} />
      ))}
    </View>
  );
  return (
    <Sheet title={s.reward} tone={t.card[chest ? 5 : 0]} art={chest && got ? <Chest size={big} at={0} /> : <Art name={artOf(n)} size={big} />} onClose={take}>
      <Txt kind="button" center>
        {chest ? s.toGiftNow : left === 1 ? s.toGiftOne : fill(s.toGift, { n: left })}
      </Txt>
      {/* As high with the things from the chest as with the days, so that the window does not jump. */}
      <View style={{ minHeight: 2 * CELL_H + GAP, gap: GAP, justifyContent: 'center' }}>
        {chest && got ? (
          <View style={{ flexDirection: 'row', gap: GAP }} accessibilityLiveRegion="polite">
            <Thing art="heart" what={fill(s.plusLives, { n: got.lives })} at={CHEST_MS - 500} />
            <Thing art="hint" what={fill(s.plusHints, { n: got.hints })} at={CHEST_MS - 350} />
            <Thing art="time" what={fill(s.minutes, { n: got.minutes ?? 0 })} at={CHEST_MS - 200} />
          </View>
        ) : (
          <>
            {/* The chest is as wide as two days. */}
            <View style={{ flexDirection: 'row' }}>{row(0, 4)}</View>
            <View style={{ flexDirection: 'row', gap: GAP }}>
              {row(4, LAST - 1)}
              {row(LAST - 1, LAST)}
            </View>
          </>
        )}
      </View>
      <Txt kind="small" center>
        {s.rewardNote}
      </Txt>
      <Btn label={!chest ? s.rewardTake : got ? s.rewardOn : s.rewardOpen} color={t.card[4]} onPress={take} />
    </Sheet>
  );
}

/** `wait` ms after the home screen is there, once a day. */
export function Reward({ wait }: { wait: number }) {
  const day = useToday();
  const due = useStore((d) => giftDue(d.wallet, d.solved.length, day));
  const [open, setOpen] = useState(false);
  useEffect(() => void wallet.healGifts(), [day]);
  useEffect(() => {
    if (!due || open) return;
    const id = setTimeout(() => setOpen(true), wait);
    return () => clearTimeout(id);
  }, [due, open, wait]);
  const close = () => {
    setOpen(false);
    offer.next();
  };
  return <Presence>{open && <Window key={day} day={day} onClose={close} />}</Presence>;
}
