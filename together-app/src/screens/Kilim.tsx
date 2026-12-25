import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { FlatList, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { clock } from '../core/i18n';
import { Band, YARN, kilimSvg } from '../core/kilim';
import { BandView, Fringe, bandHeight } from '../ui/Band';
import { Page } from '../ui/Page';
import { savePicture } from '../ui/share';
import { IconButton, Motif, Rise, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { useTheme } from '../ui/theme';

/** A shared picture holds the newest rows, so that it stays a sensible size. */
const SHARE_ROWS = 12;

export function Kilim({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const { s, save, lang } = useStore();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [shooting, setShooting] = useState(false);
  const shot = useRef<React.ComponentRef<typeof View>>(null);
  const w = Math.min(width - 40, 560);
  const bands = save.bands;

  const share = async () => {
    const newest = bands.slice(0, SHARE_ROWS);
    if (Platform.OS === 'web') {
      const p = kilimSvg(newest);
      setNote((await savePicture(p.svg, p.width, p.height)) ? s.kilimSaved : s.kilimFailed);
      return;
    }
    try {
      setShooting(true);
      await new Promise((r) => setTimeout(r, 250));
      const uri = await captureRef(shot, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png' });
    } catch { setNote(s.kilimFailed); }
    finally { setShooting(false); }
  };

  const day = (d: string) => {
    const [y, m, n] = d.split('-').map(Number);
    return new Date(y, m - 1, n).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const detail = (b: Band) => [s.modes[b.mode].name, b.mode !== 'daily' && s.tight[b.tight], b.score ? `${b.score[0]}–${b.score[1]}` : clock(b.ms), !b.score && s.snags(b.snags)].filter(Boolean).join('  ·  ');

  return (
    <Page title={s.ourKilim} onBack={onBack} right={bands.length ? <IconButton name="share" label={s.share} onPress={share} /> : undefined}>
      {bands.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 36, gap: 20 }}>
          <Motif id="elibelinde" size={108} color={t.line} />
          <Txt color={t.soft} style={{ textAlign: 'center', maxWidth: 360 }}>{s.kilimEmpty}</Txt>
        </View>
      ) : (
        <FlatList
          data={bands}
          keyExtractor={(b) => b.id}
          initialNumToRender={8}
          contentContainerStyle={{ alignItems: 'center', paddingBottom: inset.bottom + 32, paddingTop: 4 }}
          ListHeaderComponent={<View style={{ width: w }}><Txt color={t.soft} style={{ marginBottom: 14 }}>{note || s.kilimRows(bands.length)}</Txt><Fringe width={w} color={t.soft} /></View>}
          ListFooterComponent={<Fringe width={w} color={t.soft} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={`${day(item.day)}. ${detail(item)}`} accessibilityState={{ expanded: open === item.id }} onPress={() => setOpen(open === item.id ? null : item.id)} style={{ width: w }}>
              <BandView band={item} width={w} />
              {open === item.id && (
                <Rise from={-8} style={{ backgroundColor: t.card, paddingVertical: 12, paddingHorizontal: 16 }}>
                  <Txt kind="label">{day(item.day)}</Txt>
                  <Txt kind="small" color={t.soft}>{detail(item)}</Txt>
                </Rise>
              )}
            </Pressable>
          )}
        />
      )}
      {shooting && (
        <View style={{ position: 'absolute', left: -5000, top: 0 }}>
          <View ref={shot} collapsable={false} style={{ backgroundColor: '#EDE3D1', padding: 40 }}>
            <Fringe width={470} color="#C9B995" />
            {bands.slice(0, SHARE_ROWS).map((b) => <View key={b.id} style={{ height: bandHeight(470), backgroundColor: YARN.k }}><BandView band={b} width={470} /></View>)}
            <Fringe width={470} color="#C9B995" />
          </View>
        </View>
      )}
    </Page>
  );
}
