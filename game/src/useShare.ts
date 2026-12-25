import { useState } from 'react';
import { Platform, Share } from 'react-native';
import { goalOf, longDate } from './days';
import { fill, num, useLang, useStrings } from './i18n';
import { pairPicture } from './share';

/** Some frames refuse the clipboard API but still allow the old way. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    if (!ok) throw new Error('copy refused');
  }
}

/** Sends a daily result as text: the share sheet on a phone, the clipboard in a browser. */
export function useShare() {
  const s = useStrings();
  const lang = useLang();
  const [copied, setCopied] = useState(false);
  const share = async (day: string, score: number, used: readonly string[]) => {
    const date = longDate(day, lang);
    const goal = goalOf(day);
    const line = goal ? `\n${score >= goal ? '✅' : '⬜'} ${fill(s.shareGoal, { n: goal })}` : '';
    const message = fill(s.shareText, { date, score: num(score, lang), pairs: used.length, goal: line, picture: pairPicture(used) }).trim();
    try {
      if (Platform.OS === 'web') {
        await copyText(message);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } else await Share.share({ message });
    } catch {
      // The user closed the share sheet, or the browser refused the clipboard.
    }
  };
  return { share, copied };
}
