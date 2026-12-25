/** Our own question before the phone's. It says what would be sent, and yes is the player's consent to both kinds. */
import { useEffect, useState } from 'react';
import { useStrings } from '../i18n';
import { mayAsk } from '../remind/plan';
import { remind } from '../remind/remind';
import { offer } from '../shop/offer';
import { getData, setSetting, update } from '../store';
import { Btn, Sheet } from './controls';
import { Presence } from './motion';
import { Txt } from './text';
import { useTheme } from './theme';

const started = Date.now();

export function AskReminders() {
  const s = useStrings();
  const t = useTheme();
  const [show, setShow] = useState(false);
  useEffect(() => {
    // Not at the start, but when someone comes back to the menu after playing.
    if (!remind.can || Date.now() - started < 60_000) return;
    const id = setTimeout(() => {
      const d = getData();
      if (d.settings.remind || d.settings.offers || offer.coming() || !mayAsk(d, d.solved.length, Date.now())) return;
      update({ asks: d.asks + 1, askedAt: Date.now() });
      setShow(true);
    }, 700);
    return () => clearTimeout(id);
  }, []);
  const yes = async () => {
    setShow(false);
    if (!(await remind.ask())) return;
    setSetting('remind', true);
    setSetting('offers', true);
    remind.sync();
  };
  return (
    <Presence>
      {show && (
        <Sheet onClose={() => setShow(false)}>
          <Txt kind="title">{s.askRemind}</Txt>
          <Txt>{s.askRemindBody}</Txt>
          <Btn label={s.askYes} icon="bell" color={t.paper[4]} onPress={yes} />
          <Btn label={s.notNow} quiet onPress={() => setShow(false)} />
        </Sheet>
      )}
    </Presence>
  );
}
