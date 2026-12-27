import { expect, it } from 'vitest';
import { NOTHING, say, TEXTS, type Kind, type Said } from './texts';

const H = 3_600_000;
const T = new Date(2027, 0, 15, 8).getTime();
const all = (Object.keys(TEXTS) as Kind[]).flatMap((k) => TEXTS[k]);

it('says everything once, in both languages, without numbers', () => {
  for (const lang of ['tr', 'en'] as const) {
    expect(new Set(all.map((t) => t[lang])).size).toBe(33);
    for (const t of all) expect(t[lang]).not.toMatch(/[\d{}]/);
  }
});
it('never sends the same text of a kind twice in a row, also when every start plans anew', () => {
  let said: Said = NOTHING;
  const sent: Record<string, number[]> = {};
  for (let day = 0; day < 400; day++) {
    const now = T + day * 24 * H;
    // Of the four days that are planned only the first comes, then the game is opened again.
    const notes = [0, 1, 2, 3].flatMap((d) => (Object.keys(TEXTS) as Kind[]).map((key) => ({ at: now + d * 24 * H + 5 * H, key })));
    const r = say(notes, said, true, now);
    for (const k of Object.keys(TEXTS) as Kind[]) {
      const row = r.notes.filter((n) => n.key === k).map((n) => n.text!);
      (sent[k] ??= []).push(row[0]!);
      row.forEach((t, i) => i && expect(t).not.toBe(row[i - 1]));
    }
    said = r.said;
  }
  for (const k of Object.keys(TEXTS) as Kind[]) {
    sent[k]!.forEach((t, i) => i && expect(t).not.toBe(sent[k]![i - 1]));
    // At one in the afternoon the text of the morning never comes, every other one does.
    expect(new Set(sent[k]).size).toBe(TEXTS[k].filter((t) => !t.morning).length);
  }
});
it('greets the day only in the morning and speaks of a record only when there is one', () => {
  const seen = (key: Kind, hour: number, record: boolean) => new Set(Array.from({ length: 300 }, () => say([{ at: T + (hour - 8) * H, key }], NOTHING, record, T).notes[0]!.text!));
  expect(seen('reward', 10, true).size).toBe(8);
  expect(seen('reward', 12, true).size).toBe(7);
  expect(seen('daily', 18, true).size).toBe(8);
  expect(seen('daily', 18, false).size).toBe(7);
});
it('leaves the other reminders to i18n.ts', () => {
  expect(say([{ at: T, key: 'coffee' }], NOTHING, true, T)).toEqual({ notes: [{ at: T, key: 'coffee' }], said: NOTHING });
});
