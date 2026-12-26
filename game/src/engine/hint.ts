import { EMPTY, fit, isNext, levelGame, place, snip, status, type Game, type LevelData, type PieceKind } from './game';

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

/** The step after which this position can still be solved: the proven steps in another order, or any place for the very last piece. */
function onward(g: Game, steps: readonly Step[]): Step | null {
  const dead = new Set<string>();
  // Levels are small. The limit only keeps a long one from ever holding up the screen.
  let tries = 3000;
  const solve = (at: Game): Step | null | 'won' => {
    if (status(at) === 'won') return 'won';
    const key = `${sign(at)}|${at.used.join()}`;
    if (dead.has(key) || tries <= 0) return null;
    for (const step of steps) {
      const next = after(at, step);
      if (!next || --tries <= 0) continue;
      if (solve(next)) return step;
    }
    dead.add(key);
    return null;
  };
  const found = solve(g);
  if (found && found !== 'won') return found;
  const last = g.tray.filter((p) => p !== null);
  if (last.length !== 1 || g.snips) return null;
  for (let rot = 0; rot < 4; rot++)
    for (let y = 0; y < g.h; y++)
      for (let x = 0; x < g.w; x++) {
        const cells = fit(g, { ...last[0]!, rot }, x, y);
        if (cells && status(place(g, g.tray.indexOf(last[0]!), cells).game) === 'won') return { kind: last[0]!.kind, cells };
      }
  return null;
}

/** The game after this step, or null when the step cannot be made now. */
function after(g: Game, step: Step): Game | null {
  if (step.kind === 'x') return g.snips > 0 && g.cells[step.cells[0]!]! > 0 ? snip(g, step.cells[0]!).game : null;
  const slot = g.tray.findIndex((p, i) => p?.kind === step.kind && isNext(g, i));
  return slot >= 0 && step.cells.every((c) => g.cells[c] === EMPTY) ? place(g, slot, step.cells).game : null;
}

/** The next step, and how many moves to take back first. A move that was not wrong stays, also when it came earlier than in the proven solution. */
export function hintFor(l: LevelData, now: Game, past: readonly Game[]): { undo: number; step: Step } | null {
  const path = solutionPath(l);
  const steps = path.map((p) => p.step);
  const line = [...past, now];
  for (let i = line.length - 1; i >= 0; i--) {
    const s = sign(line[i]!);
    const step = path.find((p) => p.sign === s)?.step ?? onward(line[i]!, steps);
    if (step) return { undo: line.length - 1 - i, step };
  }
  return null;
}
