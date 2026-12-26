import { fit, isNext, pieceCells, type Game, type LevelData } from './game';
import { hintFor, type Step } from './hint';

/** What a player who is taken by the hand does now. One tap or one drag, never more. */
export type Coach =
  | { do: 'undo' }
  | { do: 'scissors' }
  | { do: 'cut'; step: Step }
  /** `slot` is the piece in the tray. */
  | { do: 'turn'; slot: number; step: Step }
  | { do: 'put'; slot: number; step: Step };

const corner = (g: Game, cells: readonly number[]) => [Math.min(...cells.map((c) => c % g.w)), Math.min(...cells.map((c) => Math.floor(c / g.w)))] as const;

/** `cutting`: the scissors are in hand. */
export function coachFor(l: LevelData, g: Game, past: readonly Game[], cutting: boolean): Coach | null {
  const h = hintFor(l, g, past);
  if (!h) return null;
  if (h.undo) return { do: 'undo' };
  const { step } = h;
  if (step.kind === 'x') return cutting ? { do: 'cut', step } : { do: 'scissors' };
  const [x, y] = corner(g, step.cells);
  const want = [...step.cells].sort((a, b) => a - b).join();
  const slots = g.tray.flatMap((p, i) => (p?.kind === step.kind && isNext(g, i) ? [i] : []));
  const ready = slots.find((i) => fit(g, g.tray[i]!, x, y)?.sort((a, b) => a - b).join() === want);
  if (ready !== undefined) return { do: 'put', slot: ready, step };
  return slots.length && pieceCells(g.tray[slots[0]!]!).length === step.cells.length ? { do: 'turn', slot: slots[0]!, step } : null;
}
