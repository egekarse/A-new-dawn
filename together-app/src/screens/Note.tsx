import * as Sharing from 'expo-sharing';
import React, { useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, PixelRatio, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { CARD, NOTE_MAX, NOTE_STRETCH, cardSvg, noteArt, noteCard, noteText } from '../core/note';
import { Page } from '../ui/Page';
import { Button, Txt } from '../ui/parts';
import { savePicture } from '../ui/share';
import { useStore } from '../ui/store';
import { BOARD, SPEED, TYPE, useTheme } from '../ui/theme';

/** Two messages woven into one picture, for sending to someone who is not at the table. */
export function Note({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const { s, lang, reduced } = useStore();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [text, setText] = useState({ red: '', blue: '' });
  const [status, setStatus] = useState('');
  const [side, setSide] = useState<'red' | 'blue'>('red');
  const [shooting, setShooting] = useState(false);
  const lean = useRef(new Animated.Value(0)).current;
  const shot = useRef<React.ComponentRef<typeof View>>(null);

  const wide = width >= 640;
  const size = Math.min(wide ? width * 0.42 : width - 40, wide ? height - inset.top - 160 : height * 0.5, 460);
  const red = noteText(text.red, lang);
  const blue = noteText(text.blue, lang);
  const empty = !red && !blue;
  const shown = empty ? { red: noteText(s.note.sampleRed, lang), blue: noteText(s.note.sampleBlue, lang) } : { red, blue };
  const art = useMemo(() => noteArt(shown.red, shown.blue, size, 14), [shown.red, shown.blue, size]);
  const card = useMemo(() => (shooting ? noteCard(red, blue, s.note.how, lang) : null), [shooting, red, blue, s, lang]);

  const look = (who: 'red' | 'blue' | null) => {
    if (who) setSide(who);
    Animated.timing(lean, { toValue: who ? 1 : 0, duration: reduced ? 0 : SPEED, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  };

  const share = async () => {
    setStatus('');
    if (Platform.OS === 'web') {
      setStatus((await savePicture(cardSvg(noteCard(red, blue, s.note.how, lang)), CARD.w, CARD.h)) ? s.kilimSaved : s.kilimFailed);
      return;
    }
    try {
      setShooting(true);
      await new Promise((r) => setTimeout(r, 250));
      // iOS counts in points, Android in pixels.
      const px = Platform.OS === 'ios' ? PixelRatio.get() : 1;
      const uri = await captureRef(shot, { format: 'png', quality: 1, width: CARD.w / px, height: CARD.h / px });
      await Sharing.shareAsync(uri, { mimeType: 'image/png' });
    } catch { setStatus(s.kilimFailed); }
    finally { setShooting(false); }
  };

  const angle = (Math.acos(1 / NOTE_STRETCH) * 180) / Math.PI;
  const field = (who: 'red' | 'blue') => (
    <View key={who} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 11, height: 11, backgroundColor: BOARD[who] }} />
        <Txt kind="small">{s.note[who]}</Txt>
      </View>
      <TextInput testID={`note-${who}`} value={text[who]} onChangeText={(v) => { setStatus(''); setText((x) => ({ ...x, [who]: v })); }} maxLength={NOTE_MAX} returnKeyType="done" autoCorrect={false}
        placeholder={who === 'red' ? s.note.sampleRed : s.note.sampleBlue} placeholderTextColor={t.soft} accessibilityLabel={s.note[who]}
        style={[TYPE.body, { lineHeight: undefined, minHeight: 50, minWidth: 0, outlineWidth: 0, color: t.ink, borderWidth: 1.5, borderRadius: 4, borderColor: t.soft, backgroundColor: t.card, paddingHorizontal: 14, paddingVertical: 10 }]} />
    </View>
  );

  const picture = (
    <View style={{ gap: 10, width: size, alignSelf: 'center' }}>
      <View style={{ width: size, height: size, backgroundColor: BOARD.bg, borderRadius: 4, overflow: 'hidden', justifyContent: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`${s.note.name}. ${s.red}: ${shown.red}. ${s.blue}: ${shown.blue}`}>
        <Animated.View testID="note-art" style={{ opacity: empty ? 0.45 : 1, transform: [
          { perspective: 1800 },
          { scale: lean.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
          { rotateX: lean.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${angle}deg`] }) },
          { rotateZ: side === 'blue' ? lean.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) : '0deg' },
        ] }}>
          <Svg width={size} height={size}>
            <Path d={art.red || 'M0 0'} fill={BOARD.red} /><Path d={art.blue || 'M0 0'} fill={BOARD.blue} /><Path d={art.both || 'M0 0'} fill={BOARD.both} />
          </Svg>
        </Animated.View>
      </View>
      <Txt kind="small" color={t.soft} style={{ textAlign: 'center' }}>{s.note.see}</Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['red', 'blue'] as const).map((who) => (
          <Pressable key={who} testID={`note-look-${who}`} accessibilityRole="button" accessibilityLabel={`${s.note.see}: ${s.note[who]}`} onPressIn={() => look(who)} onPressOut={() => look(null)}
            style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 4, borderWidth: 2, borderColor: who === 'red' ? t.red : t.blue, backgroundColor: pressed ? t.press : 'transparent', alignItems: 'center', justifyContent: 'center' })}>
            <Txt kind={size < 280 ? 'small' : 'label'} numberOfLines={1} adjustsFontSizeToFit>{who === 'red' ? s.note.below : s.note.right}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
  const form = (
    <View style={{ gap: 16, flex: wide ? 1 : undefined }}>
      <Txt color={t.soft}>{s.note.lead}</Txt>
      {field('red')}
      {field('blue')}
      {!wide && picture}
      <Button label={s.share} icon="share" onPress={share} disabled={empty || shooting} />
      {!!status && <Txt kind="small" color={t.soft} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{status}</Txt>}
    </View>
  );

  return (
    <Page title={s.note.name} onBack={onBack} wide={wide}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS !== 'web'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: inset.bottom + 32, flexDirection: 'row', gap: 32, width: '100%', maxWidth: wide ? 960 : 600, alignSelf: 'center' }}>
          {wide ? <>{picture}{form}</> : <View style={{ flex: 1 }}>{form}</View>}
        </ScrollView>
      </KeyboardAvoidingView>
      {card && (
        <View style={{ position: 'absolute', left: -5000, top: 0 }}>
          <View ref={shot} collapsable={false} style={{ width: CARD.w / 2, height: CARD.h / 2 }}>
            <Svg width={CARD.w / 2} height={CARD.h / 2} viewBox={`0 0 ${CARD.w} ${CARD.h}`}>{card.map((p, i) => <Path key={i} d={p.d} fill={p.fill} />)}</Svg>
          </View>
        </View>
      )}
    </Page>
  );
}
