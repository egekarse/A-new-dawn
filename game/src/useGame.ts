/** Runs one game on screen: rules, undo, effects, sounds and saving. The rules themselves live in engine/. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { blobsOf, fit, isNext, pieceCells, place, preview, snip, status, type Game, type Outcome, type Preview } from './engine/game';
import { feel } from './feel';
import { play } from './sound';
import { pairSound } from './soundFiles';
import { dayKey } from './days';
import { update } from './store';
import { delaysOf, MEET_MS, PAIR_MS, STONE_MS, type Fx } from './ui/Board';
import type { Landing } from './ui/Tray';

/** The nearest spot within reach where the piece fits. */
function snapTo(g: Game, slot: number, x: number, y: number): { at: Landing; cells: number[] } | null {
  const p = g.tray[slot];
  if (!p) return null;
  let best: { at: Landing; cells: number[] } | null = null;
  let far = 0.85;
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

/** Where a piece goes when the player taps a cell: some part of it always covers that cell. */
function aimAt(g: Game, slot: number, cell: number): { at: Landing; cells: number[] } | null {
  const p = g.tray[slot];
  if (!p) return null;
  for (const [dx, dy] of pieceCells(p)) {
    const at = { x: (cell % g.w) - dx, y: Math.floor(cell / g.w) - dy };
    const cells = fit(g, p, at.x, at.y);
    if (cells) return { at, cells };
  }
  return null;
}

/** The game on screen. It outlives the screen itself when an unfolded phone has the screen built again. */
let kept: { game: Game; past: Game[]; newShapes: string[] } | null = null;
let day: string | null = null;
let facts = new Map<string, unknown>();
export const leaveGame = () => {
  kept = null;
  day = null;
  facts = new Map();
};
/** Something that is found out when a game comes on screen and still counts when an unfolded phone has the screen built again. By then the level is solved, the record is beaten, and the same question would get another answer. */
export const useFact = <T>(name: string, find: () => T): T =>
  useState(() => {
    if (!facts.has(name)) facts.set(name, find());
    return facts.get(name) as T;
  })[0];
/** The day this game began. A game that runs past midnight still belongs to it. */
export const openDay = () => (day ??= dayKey());

export function useGame({
  start,
  history = [],
  undoDepth,
  label,
  onChange,
}: {
  start: Game;
  /** The moves before start, when a saved game goes on. */
  history?: Game[];
  /** How many steps can be taken back. */
  undoDepth: number;
  /** What rises from a pair. nth counts the pairs of one move from 0. */
  label: (o: Outcome['pairs'][number], nth: number) => string;
  onChange?: (g: Game) => void;
}) {
  const [game, setGame] = useState(() => kept?.game ?? start);
  const [past, setPast] = useState<Game[]>(() => kept?.past ?? history);
  const [fx, setFx] = useState<Fx[]>([]);
  const [hover, setHover] = useState<Preview | null>(null);
  const [wantsCut, setCutting] = useState(false);
  const [newShapes, setNewShapes] = useState<string[]>(() => kept?.newShapes ?? []);
  useEffect(() => {
    kept = { game, past, newShapes };
  }, [game, past, newShapes]);
  /** Tap to place: the chosen piece, and where it would go. */
  const [picked, setPicked] = useState<number | null>(null);
  const aim = useRef<{ at: Landing; cells: number[] } | null>(null);
  /** Set once the last animation is through. */
  const [settled, setSettled] = useState(true);
  // In a level with no pieces left the scissors are the only tool, so they are always in hand.
  const cutting = wantsCut || (game.mode === 'level' && game.snips > 0 && game.cells.some((c) => c > 0) && !game.tray.some(Boolean));
  const live = useRef(game);
  const fxId = useRef(0);
  const shown = useRef<Preview | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const change = useRef(onChange);
  change.current = onChange;

  const later = useCallback((ms: number, f: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      f();
    }, ms);
    timers.current.add(id);
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const show = useCallback((g: Game) => {
    live.current = g;
    setGame(g);
    change.current?.(g);
  }, []);

  const apply = useCallback(
    (o: Outcome, fade: Fx | null) => {
      const before = live.current;
      setPast((p) => [...p, before].slice(-undoDepth));
      show(o.game);
      setHover(null);
      setPicked(null);
      aim.current = null;
      const add: Fx[] = fade ? [fade] : [];
      const delays = delaysOf(o.pairs);
      const lastDelay = delays.at(-1) ?? 0;
      o.pairs.forEach((pair, i) => {
        const delay = delays[i]!;
        add.push({ id: ++fxId.current, kind: 'pair', pair, delay, label: label(pair, i) });
        later(delay + MEET_MS - 20, () => {
          // Every further pair of a chain sounds a step higher.
          play(pairSound(pair.chained ? o.pairs[0]!.size + i : pair.size));
          feel.pair();
          if (pair.family) later(260, () => play('family'));
        });
        if (pair.stone !== null)
          later(delay + STONE_MS - 20, () => {
            play('drop');
            feel.fuse();
          });
      });
      if (add.length) {
        const ids = new Set(add.map((f) => f.id));
        setFx((f) => [...f, ...add]);
        later((o.pairs.length ? PAIR_MS + 400 : 260) + lastDelay, () => setFx((f) => f.filter((q) => !ids.has(q.id))));
      }
      if (o.pairs.length)
        update((d) => {
          const album = { ...d.album };
          const fresh = o.pairs.map((p) => p.key).filter((k) => !album[k]);
          for (const p of o.pairs) album[p.key] = (album[p.key] ?? 0) + 1;
          if (fresh.length) setNewShapes((n) => [...n, ...fresh]);
          return { album };
        });
      const s = status(o.game);
      if (s === 'won' || s === 'over') {
        setSettled(false);
        // A solved level can go on while its last pair is still leaving. A lost game waits for the end.
        const wait = s === 'won' ? MEET_MS + 240 : (o.pairs.length ? PAIR_MS : 0) + 320;
        later(lastDelay + wait, () => {
          setSettled(true);
          play(s === 'won' ? 'win' : 'over');
        });
      } else setSettled(true);
      if (o.game.snips === 0) setCutting(false);
    },
    [label, later, show, undoDepth],
  );

  const onGrab = useCallback(() => {
    shown.current = null;
    aim.current = null;
    play('lift');
    feel.tick();
    setCutting(false);
    setPicked(null);
  }, []);

  const onHover = useCallback((slot: number, x: number, y: number) => {
    const s = snapTo(live.current, slot, x, y);
    const h = shown.current;
    if (s && h && h.cells.length === s.cells.length && h.cells.every((c, i) => c === s.cells[i])) return;
    const next = s ? preview(live.current, s.cells) : null;
    shown.current = next;
    setHover(next);
  }, []);

  const onDrop = useCallback((slot: number, x: number, y: number): Landing | null => {
    const s = snapTo(live.current, slot, x, y);
    if (!s) setHover(null);
    return s?.at ?? null;
  }, []);

  const onLand = useCallback(
    (slot: number, at: Landing): boolean => {
      const g = live.current;
      const p = g.tray[slot];
      const cells = p && fit(g, p, at.x, at.y);
      if (!cells) return false;
      const o = place(g, slot, cells);
      play(o.joined ? 'fuse' : 'drop');
      if (o.joined) feel.fuse();
      else feel.drop();
      // The pale preview deepens into the finished shape.
      apply(o, o.pairs.length ? null : { id: ++fxId.current, kind: 'fade', look: 'ghost', cells: o.blob, size: o.blob.length });
      return true;
    },
    [apply],
  );

  const onTurn = useCallback(
    (slot: number) => {
      const g = live.current;
      const p = g.tray[slot];
      if (!p) return;
      const tray = g.tray.slice();
      tray[slot] = { ...p, rot: (p.rot + 1) % 4 };
      play('turn');
      feel.tick();
      show({ ...g, tray });
    },
    [show],
  );

  const onCut = useCallback(
    (cell: number) => {
      const g = live.current;
      if (g.snips <= 0 || g.cells[cell]! <= 0) {
        feel.no();
        return;
      }
      play('snip');
      feel.fuse();
      setCutting(false);
      apply(snip(g, cell), { id: ++fxId.current, kind: 'fade', look: 'paper', cells: [cell], size: blobsOf(g).get(g.cells[cell]!)!.length });
    },
    [apply],
  );

  const onPick = useCallback(
    (slot: number) => {
      aim.current = null;
      setHover(null);
      if (picked === slot || !isNext(live.current, slot)) return onTurn(slot);
      play('lift');
      feel.tick();
      setCutting(false);
      setPicked(slot);
    },
    [picked, onTurn],
  );

  /** First tap shows the piece on the board, a second one on the same spot puts it down. */
  const onCell = useCallback(
    (cell: number) => {
      if (cutting) return onCut(cell);
      if (picked === null) return;
      if (aim.current?.cells.includes(cell)) return void onLand(picked, aim.current.at);
      aim.current = aimAt(live.current, picked, cell);
      setHover(aim.current && preview(live.current, aim.current.cells));
      if (aim.current) feel.tick();
      else feel.no();
    },
    [cutting, picked, onCut, onLand],
  );

  const reset = useCallback(
    (g: Game) => {
      clearTimers();
      setFx([]);
      setHover(null);
      setCutting(false);
      setPicked(null);
      aim.current = null;
      setSettled(true);
      show(g);
    },
    [clearTimers, show],
  );

  const undo = useCallback(
    (steps = 1) => {
      if (!past.length) return;
      const i = Math.max(0, past.length - steps);
      play('turn');
      reset(past[i]!);
      setPast(past.slice(0, i));
    },
    [past, reset],
  );

  const restart = useCallback(
    (g: Game) => {
      reset(g);
      setPast([]);
      setNewShapes([]);
    },
    [reset],
  );

  const state = useMemo(() => status(game), [game]);
  return { game, past, fx, hover, cutting, setCutting, newShapes, state, settled, onGrab, onHover, onDrop, onLand, onTurn, onCut, picked, onPick, onCell, undo, restart };
}
