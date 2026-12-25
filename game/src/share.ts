/** The daily result as plain text. The picture is made of emoji, so it arrives in any chat without a server or a file. */
import { keySize, twins } from './engine/shape';

const SQUARES = ['🟨', '🟥', '🟪', '🟦', '🟩', '🟫', '🟧', '⬛'];

/**
 * The largest pair, side by side and mirrored. It says how far someone got and what they built,
 * but not where or how, so it gives nothing away to a person who has yet to play.
 */
export function pairPicture(used: readonly string[]): string {
  if (!used.length) return '';
  // The first of the largest ones.
  const key = used.reduce((a, b) => (keySize(b) > keySize(a) ? b : a));
  const [a, b] = twins(key);
  const w = Math.max(...a.map((p) => p[0])) + 1;
  const h = Math.max(...a.map((p) => p[1])) + 1;
  const full = SQUARES[Math.min(a.length, SQUARES.length) - 1]!;
  const row = (cells: typeof a, y: number) => Array.from({ length: w }, (_, x) => (cells.some((p) => p[0] === x && p[1] === y) ? full : '⬜')).join('');
  return Array.from({ length: h }, (_, y) => `${row(a, y)}⬜${row(b, y)}`).join('\n');
}
