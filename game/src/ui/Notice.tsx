/** What the law wants a player to be told when their data is collected: who makes the game, what is processed and why. Once, before any ad is asked for. It only tells and asks for nothing. */
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useStrings } from '../i18n';
import { update } from '../store';
import { Btn, Sheet } from './controls';
import { Presence } from './motion';
import { Txt } from './text';
import { useTheme } from './theme';

/** The public address, the same as in the stores. */
const POLICY = 'https://tipatip-oyun.web.app/gizlilik';
const TERMS = 'https://tipatip-oyun.web.app/sartlar';
/** Its name in `seen`. */
export const NOTICE = 'privacy';

const openPolicy = () => void Linking.openURL(POLICY).catch(() => {});
export const openTerms = () => void Linking.openURL(TERMS).catch(() => {});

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
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOpen(true), wait);
    return () => clearTimeout(id);
  }, [wait]);
  const close = () => {
    setOpen(false);
    update((d) => ({ seen: [...d.seen.filter((x) => x !== NOTICE), NOTICE] }));
    setTimeout(onDone, 300);
  };
  return (
    <Presence>
      {open && (
        <Sheet title={s.noticeTitle} tone={t.card[5]}>
          <Txt center>{s.noticeBody}</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label={s.privacy} quiet onPress={openPolicy} style={{ flexGrow: 1 }} />
            <Btn label={s.terms} quiet onPress={openTerms} style={{ flexGrow: 1, flexShrink: 1 }} />
          </View>
          <Btn label={s.ok} color={t.card[4]} onPress={close} />
        </Sheet>
      )}
    </Presence>
  );
}
