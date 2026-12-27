/** The reward for opening the game, one a day. Comes up by itself on the home screen, and closing it in any way hands the reward over. */
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { feel } from '../feel';
import { fill, useStrings } from '../i18n';
import { offer } from '../shop/offer';
import { giftDue, giftNow, REWARDS, twice, type Gift } from '../shop/rules';
import { wallet } from '../shop/wallet';
import { play } from '../sound';
import { getData, useStore } from '../store';
import { useToday } from '../useToday';
import type { ArtName } from './art';
import { Chest, CHEST_MS, leadOf, ShutChest, type ChestKind, type Joy } from './Chest';
import { Btn, Sheet } from './controls';
import { WatchBtn } from './Goods';
import { Art, Icon } from './Icon';
import { Pop } from './juice';
import { Presence, useCalm } from './motion';
import { Txt } from './text';
import { useTheme } from './theme';

const LAST = REWARDS.length;
/** How long the check on the day is seen before the window goes. */
const SEEN_MS = 900;
const CELL_H = 88;
const GAP = 8;
/** The small chest is another one than the big one, inside and out. */
const KIND = { small: 'small', big: 'full' } as const satisfies Record<string, ChestKind>;
// The big chest is the week's greatest moment: it shakes before it opens, like the shop's fullest pack.
const JOY = { small: 1, big: 3 } as const satisfies Record<string, Joy>;

const artOf = (g: Gift): ArtName => (g.lives ? 'heart' : g.hints ? 'hint' : 'time');

/** One day of the seven. */
function Day({ n, today, had, got }: { n: number; today: boolean; had: boolean; /** What it really brought, once taken. */ got?: Gift | null }) {
  const s = useStrings();
  const t = useTheme();
  const words = useWords();
  const r = REWARDS[n - 1]!;
  const g = got ?? r;
  const face = today ? '#FFF3D0' : had ? t.done[0] : t.surface;
  return (
    <View
      accessible
      accessibilityLabel={[fill(s.giftDay, { n }), r.chest ? s.chest : words(g).join(', '), had ? s.giftHad : ''].filter(Boolean).join(', ')}
      style={{ flex: 1, height: CELL_H, borderRadius: 14, backgroundColor: face, borderWidth: 2.5, borderColor: today ? '#FFCD39' : face, alignItems: 'center', justifyContent: 'center', gap: 2 }}
    >
      <Txt kind="small" color={t.ink} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontSize: 12.5, lineHeight: 16 }}>
        {fill(s.giftDay, { n })}
      </Txt>
      {r.chest ? <ShutChest kind={KIND[r.chest]} size={r.chest === 'big' ? 60 : 46} /> : <Art name={artOf(g)} size={30} />}
      {!r.chest && (
        <Txt kind="button" color={t.ink} maxFontSizeMultiplier={1} style={{ fontSize: 14, lineHeight: 18 }}>
          {g.minutes ? fill(s.minShort, { n: g.minutes }) : `+${g.lives || g.hints}`}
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

/** What a reward holds, in words, one for each kind. */
function useWords() {
  const s = useStrings();
  return (g: Gift) => [g.lives && fill(g.lives === 1 ? s.nLife : s.nLives, { n: g.lives }), g.hints && fill(g.hints === 1 ? s.nHint : s.nHints, { n: g.hints }), g.minutes && fill(s.minutes, { n: g.minutes })].filter((q) => typeof q === 'string');
}

/** One thing that came out of the chest. */
function Thing({ art, what, at }: { art: ArtName; what: string; at: number }) {
  const t = useTheme();
  return (
    <Pop at={at} style={{ flex: 1, maxWidth: 130, borderRadius: 15, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 6, gap: 6 }}>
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
  const words = useWords();
  const { height } = useWindowDimensions();
  /** Which day of the seven it is. Stays the same once the reward is taken. */
  const [n] = useState(() => giftNow(getData().wallet, day));
  const [got, setGot] = useState<Gift | null>(null);
  const [doubled, setDoubled] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const r = REWARDS[n - 1]!;
  const { chest } = r;
  /** Collect, the cross, the veil and the back button all do the same: nobody can lose a reward by closing the window. */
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
  /** The ad was watched to the end. A chest is open by then, any other reward is still to be handed out. */
  const double = () => {
    if (doubled) return;
    const gift = got ?? wallet.takeGift();
    if (!gift) return onClose();
    wallet.gift(gift);
    setGot(twice(gift));
    setDoubled(true);
    if (!chest) timer.current = setTimeout(onClose, SEEN_MS + 300);
  };
  const calm = useCalm();
  const small = height < 700;
  const big = small ? (chest ? 92 : 76) : chest ? 150 : 104;
  /** Days until the next chest. */
  const left = REWARDS.findIndex((q, i) => i + 1 >= n && q.chest) + 1 - n;
  const row = (from: number, to: number) => (
    <View style={{ flex: 1, flexDirection: 'row', gap: GAP }}>
      {REWARDS.slice(from, to).map((_, i) => {
        const d = from + i + 1;
        return <Day key={d} n={d} today={d === n && !got} had={d < n + (got ? 1 : 0)} got={d === n ? got : null} />;
      })}
    </View>
  );
  const open = chest && got;
  const first = doubled ? 0 : CHEST_MS - 500 + (chest && !calm ? leadOf(JOY[chest]) : 0);
  return (
    <Sheet
      title={s.reward}
      tone={t.card[chest === 'big' ? 5 : chest ? 2 : 0]}
      art={chest ? <Chest kind={KIND[chest]} joy={JOY[chest]} size={big} at={0} open={!!got} {...(chest === 'small' && { sound: 'pack1', soundAt: 170 })} /> : <Art name={artOf(r)} size={big} />}
      onClose={take}
    >
      <Txt kind="button" center>
        {left === 0 ? s.toGiftNow : left === 1 ? s.toGiftOne : fill(s.toGift, { n: left })}
      </Txt>
      {/* As high with the things from the chest as with the days, so that the window does not jump. */}
      <View style={{ minHeight: 2 * CELL_H + GAP, gap: GAP, justifyContent: 'center' }}>
        {open ? (
          <View key={doubled ? 'twice' : 'once'} style={{ flexDirection: 'row', justifyContent: 'center', gap: GAP }} accessibilityLiveRegion="polite">
            {words(got).map((what, i) => (
              <Thing key={i} art={(['heart', 'hint', 'time'] as const)[i]!} what={what} at={first + i * 150} />
            ))}
          </View>
        ) : (
          <>
            {/* The big chest is as wide as two days. */}
            <View style={{ flexDirection: 'row' }}>{row(0, 4)}</View>
            <View style={{ flexDirection: 'row', gap: GAP }}>
              {row(4, LAST - 1)}
              {row(LAST - 1, LAST)}
            </View>
          </>
        )}
      </View>
      <Txt kind="small" center>
        {r.minutes ? s.rewardTime : s.rewardNote}
      </Txt>
      <Btn label={!chest ? s.rewardTake : got ? s.carryOn : s.rewardOpen} color={t.card[4]} onPress={take} />
      {/* A chest is opened first, so that everyone sees what the ad would double. */}
      {!doubled && (chest ? got : !got) && <WatchBtn color={t.card[3]} label={chest ? s.rewardTwice : `${s.rewardTwice}\n${words(twice(r)).join(', ')}`} onEarned={double} />}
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
