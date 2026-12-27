/** The first start says once where the privacy policy and the terms of use are, before any ad is asked for. It asks for nothing, and going on is no consent. */
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { stringsNow, useStrings } from '../i18n';
import { update } from '../store';
import { Btn, Sheet } from './controls';
import { Presence } from './motion';
import { Txt } from './text';
import { useTheme } from './theme';

/** The public addresses, the same as in the stores. Each page holds both languages and shows the one named behind the #. */
const SITE = 'https://tipatip-oyun.web.app';
const open = (page: 'gizlilik' | 'sartlar') => void Linking.openURL(`${SITE}/${page}#${stringsNow().lang}`).catch(() => {});
/** Its name in `seen`. */
export const NOTICE = 'privacy';

const openPolicy = () => open('gizlilik');
export const openTerms = () => open('sartlar');

export function PolicyLink() {
  const s = useStrings();
  return (
    <Pressable onPress={openPolicy} accessibilityRole="link" hitSlop={8} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Txt style={{ textDecorationLine: 'underline' }}>{s.privacyAll}</Txt>
    </Pressable>
  );
}

/** `wait` ms after the home screen is there. `onDone` once it has gone. */
export function Notice({ wait, onDone }: { wait: number; onDone: () => void }) {
  const s = useStrings();
  const t = useTheme();
  const [here, setHere] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setHere(true), wait);
    return () => clearTimeout(id);
  }, [wait]);
  const close = () => {
    setHere(false);
    update((d) => ({ seen: [...d.seen.filter((x) => x !== NOTICE), NOTICE] }));
    setTimeout(onDone, 300);
  };
  return (
    <Presence>
      {here && (
        <Sheet title={s.noticeTitle} tone={t.card[5]}>
          <Txt center>{s.noticeBody}</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label={s.policy} quiet slim onPress={openPolicy} style={{ flexGrow: 1, flexShrink: 1 }} />
            <Btn label={s.terms} quiet slim onPress={openTerms} style={{ flexGrow: 1, flexShrink: 1 }} />
          </View>
          <Btn label={s.carryOn} color={t.card[4]} onPress={close} />
        </Sheet>
      )}
    </Presence>
  );
}
