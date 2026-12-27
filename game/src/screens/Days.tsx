import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { pressed as answer } from '../feel';
import { FIRST_DAY, goalOf, longDate, monthGrid, monthName, onTime, shift, streakOf, weekday } from '../days';
import { fill, num, useLang, useStrings } from '../i18n';
import { GIFTS, giftsHad, toChest } from '../shop/rules';
import { useStore } from '../store';
import { Btn, IconBtn, Slab } from '../ui/controls';
import { Gifts } from '../ui/Gifts';
import { Glyph } from '../ui/Glyph';
import { Art } from '../ui/Icon';
import { outline } from '../ui/outline';
import { Txt } from '../ui/text';
import { edgeOf, useTheme } from '../ui/theme';
import { useToday } from '../useToday';
import type { Go } from './nav';
import { Page } from './Page';

/** All daily games by month. Days played on time turn into paper and fuse, so every month makes shapes of its own. */
export function DaysScreen({ start, go }: { start?: string; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const lang = useLang();
  const { width } = useWindowDimensions();
  const results = useStore((d) => d.results);
  const begun = useStore((d) => d.daily?.day);
  const today = useToday();
  const [open, setOpen] = useState(start ?? today);
  const [month, setMonth] = useState((start ?? today).slice(0, 7));
  const u = Math.floor(Math.min((width - 32) / 7, 62));
  const color = t.card[5]!;
  const days = monthGrid(`${month}-01`);
  const rows = Math.ceil(days.length / 7);
  const time = onTime(results);
  const of = (day: string) => results.find((r) => r.day === day);
  const at = (i: number) => [i % 7, Math.floor(i / 7)] as const;
  const can = (day: string) => day >= FIRST_DAY && day <= today;
  const cells = days.flatMap((day, i) => (day && time.has(day) ? [at(i)] : []));
  const draw = (list: (readonly [number, number])[]) => outline(list, u, u * 0.05, u * 0.24, u * 0.13);
  const paper = draw(cells);
  const wells = days.flatMap((day, i) => (day && can(day) && !time.has(day) ? [draw([at(i)])] : [])).join('');
  const late = days.flatMap((day, i) => (day && of(day)?.late ? [outline([at(i)], u, u * 0.1, u * 0.19, 0)] : [])).join('');
  const met = (r: { day: string; score: number }) => r.score >= (goalOf(r.day) ?? Infinity);
  const goal = goalOf(open);
  const shown = of(open);
  const streak = streakOf(results, today);
  const had = giftsHad(streak, time.has(today));
  /** Days until the next chest. */
  const chest = time.has(today) ? toChest(GIFTS, (had % GIFTS.length) + 1) + 1 : toChest(GIFTS, had + 1);
  return (
    <Page title={s.daily} go={go} max={7 * u}>
      <Slab face={color} style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Txt kind="title" color={t.onPaper} numberOfLines={1} style={{ flex: 1, fontSize: 20, lineHeight: 27 }}>
            {streak > 1 ? fill(s.streak, { n: streak }) : s.daily}
          </Txt>
          <Txt kind="small" color={t.onPaper}>
            {chest === 0 ? s.toPuzzleNow : chest === 1 ? s.toPuzzleOne : fill(s.toPuzzle, { n: chest })}
          </Txt>
        </View>
        <Gifts done={had} next={of(today) ? null : had} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Txt kind="small" color={t.onPaper}>
            {fill(s.giftDay, { n: GIFTS.length })}
          </Txt>
          {/* On a narrow phone the pictures say it without words. */}
          <Art name="heart" size={20} />
          <Txt kind="small" color={t.onPaper} style={{ marginLeft: -6 }}>
            {width < 390 ? `+${GIFTS.at(-1)!.lives}` : fill(s.plusLives, { n: GIFTS.at(-1)!.lives })}
          </Txt>
          <Art name="hint" size={20} />
          <Txt kind="small" color={t.onPaper} style={{ marginLeft: -6 }}>
            {width < 390 ? `+${GIFTS.at(-1)!.hints}` : fill(s.plusHints, { n: GIFTS.at(-1)!.hints })}
          </Txt>
          <Art name="time" size={20} />
          <Txt kind="small" color={t.onPaper} style={{ marginLeft: -6 }}>
            {fill(s.minShort, { n: GIFTS.at(-1)!.minutes! })}
          </Txt>
        </View>
      </Slab>
      <Txt kind="small" style={{ marginTop: 10, marginBottom: 14 }}>
        {s.giftBody}
      </Txt>
      {!of(today) && <Btn label={begun === today ? s.goOn : s.playToday} icon="play" onPress={() => go({ name: 'daily' })} style={{ marginBottom: 18 }} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Txt kind="title" style={{ flex: 1, fontSize: 22, lineHeight: 30 }}>
          {monthName(`${month}-01`, lang)}
        </Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn name="back" label={s.monthBack} disabled={month <= FIRST_DAY.slice(0, 7)} onPress={() => setMonth(shift(`${month}-01`, -1).slice(0, 7))} />
          <IconBtn name="next" label={s.monthOn} disabled={month >= today.slice(0, 7)} onPress={() => setMonth(shift(`${month}-28`, 7).slice(0, 7))} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 2 }} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 7 }, (_, i) => (
          <Txt key={i} kind="small" center style={{ width: u }}>
            {weekday(i, lang)}
          </Txt>
        ))}
      </View>
      <View style={{ width: 7 * u, height: rows * u + 6, marginBottom: 18 }}>
        <Svg width={7 * u} height={rows * u + 6} style={StyleSheet.absoluteFill}>
          {wells !== '' && <Path d={wells} fill={t.surface} />}
          {late !== '' && <Path d={late} fill="none" stroke={color} strokeWidth={3} />}
          {paper !== '' && <Path d={paper} fill={edgeOf(color)} transform={`translate(0 ${u * 0.06})`} />}
          {paper !== '' && <Path d={paper} fill={color} />}
        </Svg>
        {days.map((day, i) => {
          if (!day) return null;
          const r = of(day);
          const [x, y] = at(i);
          const mark = day === open && r;
          return (
            <Pressable
              key={day}
              disabled={!can(day)}
              onPress={() => {
                answer();
                if (r) setOpen(day);
                else go(day === today ? { name: 'daily' } : { name: 'daily', day });
              }}
              accessibilityRole="button"
              accessibilityLabel={`${longDate(day, lang)}, ${r ? `${num(r.score, lang)}${met(r) ? `, ${s.goalMet}` : ''}${r.late ? `, ${s.dayLate}` : ''}` : s.dayOpen}`}
              accessibilityState={{ disabled: !can(day), selected: !!mark }}
              style={({ pressed }) => ({ position: 'absolute', left: x * u, top: y * u, width: u, height: u, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : can(day) ? 1 : 0.45 })}
            >
              {(mark || (day === today && !r)) && (
                <View style={{ position: 'absolute', left: u * 0.05, top: u * 0.05, right: u * 0.05, bottom: u * 0.05, borderRadius: u * 0.24, borderWidth: 3, borderColor: mark ? t.ink : color }} />
              )}
              <Txt kind="button" color={time.has(day) ? t.onPaper : t.ink}>
                {Number(day.slice(8))}
              </Txt>
              {r && met(r) && <View style={{ position: 'absolute', bottom: u * 0.14, width: 5, height: 5, borderRadius: 3, backgroundColor: time.has(day) ? t.onPaper : color }} />}
            </Pressable>
          );
        })}
      </View>
      {shown && (
        <View style={{ backgroundColor: t.surface, borderRadius: 22, padding: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Txt kind="button" style={{ flex: 1 }}>
              {longDate(open, lang)}
            </Txt>
            <Txt kind="title">{num(shown.score, lang)}</Txt>
          </View>
          {goal && <Txt kind="small">{met(shown) ? `${s.goalMet} · ${goal}` : fill(s.goal, { n: goal })}</Txt>}
          {shown.used && shown.used.length > 0 && (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {shown.used.map((k) => (
                  <Glyph key={k} shape={k} size={40} cell={11} look="paper" />
                ))}
              </View>
            </>
          )}
        </View>
      )}
      <Txt kind="small" style={{ marginTop: 16 }}>
        {s.daysBody}
      </Txt>
    </Page>
  );
}
