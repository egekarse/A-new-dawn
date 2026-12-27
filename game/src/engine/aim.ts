/** Where a piece in the air would go. */
import { fit, type Game } from './game';

export type Aim = { at: { x: number; y: number }; cells: number[] };

/** How near, in cells, a spot has to be. */
const REACH = 0.85;
/** A new spot has to be nearer by this much, so that a finger on the border between two does not make the preview flicker. */
export const STICK = 0.12;
/** A finger rolls a little as it leaves the glass. The piece still lands where the preview was. */
export const STICK_DROP = 0.4;

/** The nearest spot within reach where the piece fits. x and y: the corner of the piece, in cells. last: the spot shown until now. */
export function aimFor(g: Game, slot: number, x: number, y: number, last: Aim | null = null, stick = STICK): Aim | null {
  const p = g.tray[slot];
  if (!p) return null;
  let best: Aim | null = null;
  let far = REACH;
  if (last) {
    const d = Math.hypot(last.at.x - x, last.at.y - y) - stick;
    if (d < far) {
      best = last;
      far = d;
    }
  }
  for (const cx of [Math.floor(x), Math.floor(x) + 1])
    for (const cy of [Math.floor(y), Math.floor(y) + 1]) {
      const d = Math.hypot(cx - x, cy - y);
      if (d >= far) continue;
      const cells = fit(g, p, cx, cy);
      if (cells) {
        best = { at: { x: cx, y: cy }, cells };
        far = d;
      }
    }
  return best;
}
