import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALBUM_TOTAL, FAMILIES } from '../engine/game';
import { keySize } from '../engine/shape';
import { pressed as answer } from '../feel';
import { fill, useStrings } from '../i18n';
import { useStore } from '../store';
import { Btn, Sheet, Slab } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import { Art } from '../ui/Icon';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Page } from './Page';

export function AlbumScreen({ go }: { go: Go }) {
  const s = useStrings();
  const album = useStore((d) => d.album);
  const t = useTheme();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  // Four in a row on a phone.
  const room = Math.min(560, width - inset.left - inset.right - 32);
  const tile = Math.floor((room + 9) / Math.max(4, Math.floor(room / 92))) - 9;
  const [open, setOpen] = useState<string | null>(null);
  const known = new Set(FAMILIES.flat());
  const large = Object.keys(album).filter((k) => !known.has(k)).sort((a, b) => keySize(a) - keySize(b));
  const groups = [{ title: fill(s.squares, { n: '1–3' }), list: FAMILIES.slice(0, 3).flat() }, ...FAMILIES.slice(3).map((f, i) => ({ title: fill(s.squares, { n: i + 4 }), list: f })), ...(large.length ? [{ title: fill(s.squares, { n: '7+' }), list: large }] : [])];
  const got = FAMILIES.flat().filter((k) => album[k]).length;
  const n = open ? (album[open] ?? 0) : 0;
  return (
    <>
      <Page title={s.shapes} go={go}>
        <Slab face={t.card[4]!} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, paddingHorizontal: 16 }}>
          <Art name="trophy" size={98} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt kind="number" color={t.onPaper} style={{ fontSize: 30, lineHeight: 38 }}>
              {got} / {ALBUM_TOTAL}
            </Txt>
            <Txt kind="small" color={t.onPaper} style={{ fontSize: 16, lineHeight: 21 }}>
              {s.collected}
            </Txt>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: '#016552', marginTop: 6, overflow: 'hidden' }}>
              <View style={{ width: `${(got / ALBUM_TOTAL) * 100}%`, minWidth: got ? 10 : 0, height: 10, borderRadius: 5, backgroundColor: '#FFCD39' }} />
            </View>
          </View>
        </Slab>
        <Txt kind="small" style={{ marginTop: 14, marginBottom: 18 }}>
          {s.albumBody}
        </Txt>
        {groups.map((g) => (
          <View key={g.title} style={{ marginBottom: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 }}>
              <Txt kind="title" style={{ fontSize: 20, lineHeight: 27 }}>
                {g.title}
              </Txt>
              <Txt kind="small" style={{ marginLeft: 'auto' }}>
                {g.list.filter((k) => album[k]).length} / {g.list.length}
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
              {g.list.map((k) => {
                const has = !!album[k];
                return (
                  <Pressable key={k} onPress={() => (answer(), setOpen(k))} accessibilityRole="button" accessibilityLabel={`${g.title}. ${has ? fill(s.timesPaired, { n: album[k]! }) : s.notYet}`} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Slab face={has ? t.raised : t.surface} edge={has ? t.line : t.under} r={15} deep={2} style={{ width: tile, height: tile, alignItems: 'center', justifyContent: 'center' }}>
                      <Glyph shape={k} size={tile * 0.76} cell={tile * 0.19} look={has ? 'paper' : 'off'} />
                    </Slab>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </Page>
      <Presence>
        {open && (
          <Sheet title={keySize(open) === 1 ? s.square : fill(s.squares, { n: keySize(open) })} tone={n > 0 ? t.card[4] : t.card[3]} onClose={() => setOpen(null)}>
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Glyph shape={open} size={210} cell={52} look={n > 0 ? 'paper' : 'off'} />
              <Txt>{n === 0 ? s.notYet : n === 1 ? s.timesOnce : fill(s.timesPaired, { n })}</Txt>
            </View>
            <Btn label={s.gotIt} color={n > 0 ? t.card[4] : t.card[3]} onPress={() => setOpen(null)} />
          </Sheet>
        )}
      </Presence>
    </>
  );
}
