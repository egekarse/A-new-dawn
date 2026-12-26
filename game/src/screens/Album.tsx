import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { FAMILIES } from '../engine/game';
import { keySize } from '../engine/shape';
import { fill, useStrings } from '../i18n';
import { useStore } from '../store';
import { Btn, Sheet } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import type { Go } from './nav';
import { Page } from './Page';

export function AlbumScreen({ go }: { go: Go }) {
  const s = useStrings();
  const album = useStore((d) => d.album);
  const [open, setOpen] = useState<string | null>(null);
  const known = new Set(FAMILIES.flat());
  const large = Object.keys(album).filter((k) => !known.has(k)).sort((a, b) => keySize(a) - keySize(b));
  const groups = [{ title: fill(s.squares, { n: '1–3' }), list: FAMILIES.slice(0, 3).flat() }, ...FAMILIES.slice(3).map((f, i) => ({ title: fill(s.squares, { n: i + 4 }), list: f })), ...(large.length ? [{ title: fill(s.squares, { n: '7+' }), list: large }] : [])];
  const n = open ? (album[open] ?? 0) : 0;
  return (
    <>
      <Page title={s.shapes} go={go}>
        <Txt style={{ marginBottom: 20 }}>{s.albumBody}</Txt>
        {groups.map((g) => (
          <View key={g.title} style={{ marginBottom: 22 }}>
            <View style={{ flexDirection: 'row', marginBottom: 6 }}>
              <Txt kind="button">{g.title}</Txt>
              <Txt kind="small" style={{ marginLeft: 'auto' }}>
                {g.list.filter((k) => album[k]).length}/{g.list.length}
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {g.list.map((k) => (
                <Pressable key={k} onPress={() => setOpen(k)} accessibilityRole="button" accessibilityLabel={`${g.title}. ${album[k] ? fill(s.timesPaired, { n: album[k] }) : s.notYet}`} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                  <Glyph shape={k} size={58} cell={14} look={album[k] ? 'paper' : 'off'} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </Page>
      <Presence>
        {open && (
          <Sheet onClose={() => setOpen(null)}>
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Glyph shape={open} size={210} cell={52} look={n > 0 ? 'paper' : 'off'} />
              <Txt kind="title">{keySize(open) === 1 ? s.square : fill(s.squares, { n: keySize(open) })}</Txt>
              <Txt>{n === 0 ? s.notYet : n === 1 ? s.timesOnce : fill(s.timesPaired, { n })}</Txt>
            </View>
            <Btn label={s.close} quiet onPress={() => setOpen(null)} />
          </Sheet>
        )}
      </Presence>
    </>
  );
}
