import type { Measure } from './types';

export type LengthUnit = 'cm' | 'in';

/** The shortest and longest length anything here accepts, typed, counted or read back: up to a kilometre. */
export const LEAST_MM = 0.1;
export const MOST_MM = 1e6;

const IN = 25.4;
const perUnit = (u: LengthUnit) => (u === 'cm' ? 10 : IN);

/** Decimals worth showing for a given range: never more than the measurement can support. */
export function decimalsFor(err: number, u: LengthUnit): number {
  if (u === 'in') return err < 1.6 ? 2 : err < 6 ? 1 : 0;
  return err < 10 ? 1 : 0;
}

export function number(mm: number, u: LengthUnit, comma: boolean, decimals = 1): string {
  const f = 10 ** decimals;
  const v = Math.round((mm / perUnit(u)) * f) / f;
  const s = Number.isInteger(v) ? String(v) : v.toFixed(decimals);
  return comma ? s.replace('.', ',') : s;
}

/** 32.25 as "32 1/4": what a tape in inches says, when the length is exactly that. */
function sixteenths(v: number): string | null {
  const n = Math.round(v * 16);
  if (Math.abs(v * 16 - n) > 0.01 || n % 8 === 0) return null; // halves read well as they are
  const [top, bottom] = n % 4 === 0 ? [(n / 4) % 4, 4] : n % 2 === 0 ? [(n / 2) % 8, 8] : [n % 16, 16];
  return `${n >= 16 ? `${Math.floor(n / 16)} ` : ''}${top}/${bottom}`;
}

export type Format = ReturnType<typeof makeFormat>;

export function makeFormat(u: LengthUnit, comma: boolean) {
  const sym = u === 'cm' ? 'cm' : 'in';
  const len = (mm: number, decimals = 1): string => {
    // Long lengths read better in the big unit: 144.5 m, 23 ft 4 in.
    if (u === 'cm' && mm >= 10000) return `${number(mm / 100, u, comma, decimals + 1)} m`;
    if (u === 'in' && mm >= 20 * 12 * IN) {
      const all = Math.round(mm / IN);
      return `${Math.floor(all / 12)} ft${all % 12 ? ` ${all % 12} in` : ''}`;
    }
    return `${number(mm, u, comma, decimals)} ${sym}`;
  };
  return {
    unit: u,
    sym,
    comma,
    /** A plain length: "92 cm". */
    len,
    /** Without the unit, for fields. */
    num: (mm: number) => (u === 'in' ? sixteenths(mm / IN) : null) ?? number(mm, u, comma),
    /** A measurement, with only the decimals its range supports. */
    measure: (m: Measure) => len(m.mm, decimalsFor(m.err, u)),
    /** The two ends of a measurement's range. */
    ends: (m: Measure): [string, string] => {
      const d = decimalsFor(m.err, u);
      return [len(Math.max(0, m.mm - m.err), d), len(m.mm + m.err, d)];
    },
    /** "± 4 cm" */
    plus: (m: Measure) => `± ${len(m.err, decimalsFor(m.err, u))}`,
    /** Small differences, shown in mm when that reads better. */
    fine: (mm: number) => (u === 'cm' && Math.abs(mm) < 10 ? `${Math.max(1, Math.round(Math.abs(mm)))} mm` : len(Math.abs(mm), u === 'in' && Math.abs(mm) < 12 ? 2 : 1)),
    /** Reads "92", "92,5", "92.5", "1.20 m" and "3' 2\"" into mm. */
    parse: (text: string): number | null => parseLength(text, u, comma),
    angle: (deg: number) => `${Math.max(5, Math.round(deg / 5) * 5)}°`,
  };
}

export function parseLength(text: string, u: LengthUnit, comma = false): number | null {
  let s = text.trim().toLowerCase().replace(/[’‘′]/g, "'").replace(/[”“″]|''/g, '"').replace(/i\u0307/g, 'i').replace(/inches|inch|inç/, 'in').replace(/feet|foot|fit|ayak/, 'ft');
  // Where the comma marks decimals, 1.234 is one thousand two hundred and thirty-four.
  if (comma && /^[1-9]\d{0,2}(\.\d{3})+(,|\D|$)/.test(s)) s = s.replace(/\./g, '');
  if (!comma && /^[1-9]\d{0,2}(,\d{3})+(\.|\D|$)/.test(s)) s = s.replace(/,/g, '');
  s = s.replace(',', '.');
  if (!s) return null;
  // Fractions, the way tapes in inches are read: 32 1/2, 32½, 5' 3 1/4".
  const eighths = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
  s = s.replace(/[¼½¾⅛⅜⅝⅞]/g, (x) => ` ${eighths[x as keyof typeof eighths]}`);
  s = s.replace(/(?:(\d+)[\s-]+)?(\d{1,2})\/(\d{1,2})(?!\d)/, (all, w, a, b) => (Number(b) > Number(a) ? String(Number(w ?? 0) + Number(a) / Number(b)) : all));
  const feet = s.trim().match(/^(\d+(?:\.\d+)?)\s*(?:'|ft)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in)?)?$/);
  if (feet) return sane((Number(feet[1]) * 12 + Number(feet[2] ?? 0)) * IN);
  const m = s.trim().match(/^(\d*\.?\d+|\d+\.)\s*(mm|cm|m|in|")?$/);
  if (!m) return null;
  const v = Number(m[1]);
  const k = m[2] === 'mm' ? 1 : m[2] === 'cm' ? 10 : m[2] === 'm' ? 1000 : m[2] ? IN : perUnit(u);
  return sane(v * k);
}

const sane = (mm: number) => (Number.isFinite(mm) && mm >= LEAST_MM && mm <= MOST_MM ? mm : null);

/** 4.5 as "4½", so counts read the way people say them. */
export function countText(n: number, comma: boolean): string {
  const q = Math.round(n * 4) / 4;
  if (Math.abs(q - n) > 0.02) {
    const s = n.toFixed(1);
    return comma ? s.replace('.', ',') : s;
  }
  const whole = Math.floor(q);
  const part = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[q - whole] ?? '';
  return whole === 0 && part ? part : `${whole}${part}`;
}
