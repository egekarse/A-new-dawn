import { describe, expect, it } from 'vitest';
import { Lang, STRINGS, Strings } from '../src/core/i18n';
import { CARD, NOTE_MAX, noteArt, noteCard, noteText } from '../src/core/note';

const boxes = (d: string) => [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h(-?[\d.]+)v(-?[\d.]+)/g)].map((m) => m.slice(1).map(Number));

describe('secret note', () => {
  it('writes Turkish capitals the Turkish way', () => {
    expect(noteText('seni özledim ığdır', 'tr')).toBe('SENİ ÖZLEDİM IĞDIR');
    expect(noteText('dinner? i will', 'en')).toBe('DINNER? I WILL');
    expect(noteText('çğışöü', 'tr')).toBe('ÇĞIŞÖÜ');
  });
  it('keeps what it can show and drops the rest', () => {
    expect(noteText('  Café  ❤️ 🎉 ok’ ', 'en')).toBe("CAFE ♥ OK'");
    expect(noteText('🎉🎉', 'en')).toBe('');
    expect(noteText('日本', 'en')).toBe('');
    expect(noteText('i̇yi', 'en')).toBe('IYI');
  });
  it('stays inside the picture, whatever is typed', () => {
    const texts = ['I', 'W'.repeat(NOTE_MAX), 'A B C D E F G H I J K L M N', 'ŞÖĞÜT AĞACI ÇİĞ KÖFTE', '♥', ''];
    for (const a of texts) for (const b of texts) {
      const art = noteArt(a, b, 300, 14);
      for (const d of [art.red, art.blue, art.both]) for (const [x, y, w, h] of boxes(d)) {
        expect(x).toBeGreaterThanOrEqual(13.9); expect(y).toBeGreaterThanOrEqual(13.9);
        expect(x + w).toBeLessThanOrEqual(286.1); expect(y + h).toBeLessThanOrEqual(286.1);
      }
      if (a) expect(art.red).not.toBe('');
    }
  });
  it('weaves the how-to into the card in both languages', () => {
    for (const [lang, s] of Object.entries(STRINGS) as [Lang, Strings][]) {
      const card = noteCard('A', 'B', s.note.how, lang);
      for (const p of card.slice(5)) {
        expect(p.d).not.toBe('');
        for (const [x, y, w, h] of boxes(p.d)) { expect(x).toBeGreaterThanOrEqual(0); expect(x + w).toBeLessThanOrEqual(CARD.w); expect(y + h).toBeLessThanOrEqual(CARD.h); }
      }
    }
  });
});
