/** What the reminders with texts of their own say, in Ege's words, Turkish and English side by side. One line each, and no amounts: a text must stay true when the rules change. */
export type Kind = 'reward' | 'chest' | 'again' | 'daily';
type Text = { tr: string; en: string; /** Only before noon. */ morning?: true; /** Only for someone with a result to beat. */ record?: true };

export const TEXTS: Record<Kind, Text[]> = {
  /** A reward waits. */
  reward: [
    { tr: 'Günlük ödülün hazır!', en: 'Your daily reward is ready!' },
    { tr: 'Bugünkü ödülünü kap!', en: 'Grab today’s reward!' },
    { tr: 'Bugün de bir hediyen var!', en: 'Another gift for you!' },
    { tr: 'Günlük hediye zamanı!', en: 'It’s daily gift time!' },
    { tr: 'Bugünkü sürprizin hazır!', en: 'Today’s surprise is ready!' },
    { tr: 'Günün hediyesi seni bekliyor!', en: 'Your daily gift awaits!' },
    { tr: 'Hediyeni açmaya ne dersin?', en: 'Ready to open your gift?' },
    { tr: 'Güne bir hediyeyle başla!', en: 'Start your day with a gift!', morning: true },
  ],
  /** The chest of day 7 waits. */
  chest: [
    { tr: 'Bugün sandık günü!', en: 'It’s chest day!' },
    { tr: 'Büyük sandık seni bekliyor!', en: 'Your treasure chest awaits!' },
    { tr: 'Hazine zamanı!', en: 'It’s treasure time!' },
    { tr: 'Sandığını açmaya hazır mısın?', en: 'Ready to open your chest?' },
    { tr: 'Bugünün ödülü büyük!', en: 'Today’s reward is a big one!' },
    { tr: 'Sandığın hazır!', en: 'Your chest is ready!' },
    { tr: 'Bugün büyük ödül günü!', en: 'It’s the big reward day!' },
    { tr: 'Hazine sandığını kap!', en: 'Claim your treasure chest!' },
  ],
  /** After a day away. Nothing here may say that a day was missed or that the week begins again. */
  again: [
    { tr: 'Ödüllerin seni bekliyor!', en: 'Your rewards await!' },
    { tr: 'Bir hediyen var!', en: 'A gift for you!' },
    { tr: 'Bugünkü hediyeni kap!', en: 'Grab today’s gift!' },
    { tr: 'Hediyeni almayı unutma!', en: 'Don’t forget your gift!' },
    { tr: 'Hediye zamanı!', en: 'It’s gift time!' },
    { tr: 'Bugünün hediyesi hazır!', en: 'Today’s gift is ready!' },
    { tr: 'Küçük bir sürpriz seni bekliyor!', en: 'A little surprise awaits!' },
    { tr: 'Ödül zamanı!', en: 'It’s reward time!' },
    { tr: 'Hediyeni almaya ne dersin?', en: 'Ready to claim your gift?' },
  ],
  daily: [
    { tr: 'Günlük bulmacan hazır!', en: 'Your daily puzzle is ready!' },
    { tr: 'Biraz da bulmaca zamanı!', en: 'It’s puzzle time!' },
    { tr: 'Bugün rekorunu kırabilir misin?', en: 'Can you beat your record today?', record: true },
    { tr: 'Bakalım bugün kaç puan toplayacaksın!', en: 'How high can you score today?' },
    { tr: 'Bulmaca molasına ne dersin?', en: 'Time for a puzzle break?' },
    { tr: 'Bugünkü bulmacaya hazır mısın?', en: 'Ready for today’s puzzle?' },
    { tr: 'Parçalar hazır, sıra sende!', en: 'The pieces are ready. Your move!' },
    { tr: 'Bugünün eşleşmeleri seni bekliyor!', en: 'Today’s matches await!' },
  ],
};

/** What was planned last, and the text of each kind that came last before that. Kept on the phone, because every start plans anew. */
export type Said = { last: Partial<Record<Kind, number>>; plan: { at: number; kind: Kind; text: number }[] };
export const NOTHING: Said = { last: {}, plan: [] };

/** Gives every reminder its text by chance, never the one its kind had before, also not one that has already come. */
export function say<N extends { at: number; key: string }>(notes: N[], said: Said, record: boolean, now: number, rand: () => number = Math.random): { notes: (N & { text?: number })[]; said: Said } {
  const last = { ...said.last };
  for (const p of said.plan) if (p.at <= now) last[p.kind] = p.text;
  const before = { ...last };
  const plan: Said['plan'] = [];
  const out = notes.map((n) => {
    if (!(n.key in TEXTS)) return n;
    const kind = n.key as Kind;
    const may = TEXTS[kind].flatMap((t, i) => (i === last[kind] || (t.morning && new Date(n.at).getHours() >= 12) || (t.record && !record) ? [] : [i]));
    const text = may[Math.floor(rand() * may.length)]!;
    last[kind] = text;
    plan.push({ at: n.at, kind, text });
    return { ...n, text };
  });
  return { notes: out, said: { last: before, plan } };
}
