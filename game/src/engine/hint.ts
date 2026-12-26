import { levelGame, place, snip, type Game, type LevelData, type PieceKind } from './game';

export type Step = { kind: PieceKind | 'x'; cells: number[] };

/** What makes two moments of a level equal: the paper on the board and below it, the pieces left, the snips left. */
const sign = (g: Game) =>
  `${g.cells.map((c, i) => (c > 0 ? (g.under?.includes(i) ? 'O' : 'o') : '.')).join('')}|${g.tray.flatMap((p) => (p ? [p.kind] : [])).sort().join('')}|${g.snips}`;

/** Every position on the proven way to the solution, with the step that follows. */
export function solutionPath(l: LevelData): { sign: string; step: Step }[] {
  let g = levelGame(l);
  return l.a.map(([kind, ...cells]) => {
    const step = { kind: kind as Step['kind'], cells: cells as number[] };
    const at = sign(g);
    if (step.kind === 'x') g = snip(g, step.cells[0]!).game;
    else g = place(g, g.tray.findIndex((p) => p?.kind === step.kind), step.cells).game;
    return { sign: at, step };
  });
}

/** The next step, and how many moves to take back first. */
export function hintFor(l: LevelData, now: Game, past: readonly Game[]): { undo: number; step: Step } | null {
  const path = solutionPath(l);
  const line = [...past, now];
  for (let i = line.length - 1; i >= 0; i--) {
    const s = sign(line[i]!);
    const hit = path.find((p) => p.sign === s);
    if (hit) return { undo: line.length - 1 - i, step: hit.step };
  }
  return null;
}
