import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fitsAnywhere, isNext, type Game } from '../engine/game';
import type { Coach } from '../engine/coach';
import type { Step } from '../engine/hint';
import { fill, useStrings } from '../i18n';
import { useStore } from '../store';
import { Board, type Finished } from '../ui/Board';
import { HelpBtn, IconBtn } from '../ui/controls';
import { useHover } from '../ui/hover';
import { gameLayout } from '../ui/layout';
import { useReader } from '../ui/motion';
import { useTheme } from '../ui/theme';
import { Demo, newMotion, PieceFace, TapHere, TrayPiece, type Motion } from '../ui/Tray';
import type { useGame } from '../useGame';

/** Where everything on the play screen goes, for this window and this board. */
export function useFrame(g: Pick<Game, 'w' | 'h' | 'tray'>, info: number, infoMax = info, helps = false, tool = false) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  return useMemo(() => gameLayout(width, height, inset, g.w, g.h, g.tray.length, info, infoMax, helps, tool), [width, height, inset, g.w, g.h, g.tray.length, info, infoMax, helps, tool]);
}

type Controller = ReturnType<typeof useGame>;

/** Someone who has not moved for this long may want to know that there are hints. */
const IDLE_MS = 25_000;

/** True once the player has done nothing for a while. */
export function useIdle(c: Controller, also?: unknown) {
  const [idle, setIdle] = useState(false);
  const board = c.game.cells.join();
  const done = c.state === 'won' || c.state === 'over';
  const holds = useHover(c.hover, (h) => !!h);
  useEffect(() => {
    setIdle(false);
    if (done || holds) return;
    const id = setTimeout(() => setIdle(true), IDLE_MS);
    return () => clearTimeout(id);
  }, [board, also, holds, c.cutting, done]);
  return idle;
}

/** Board and tray, the same for every mode. */
export function Table({ c, layout, hint, demo: shown, coach, teach, finished }: { c: Controller; layout: ReturnType<typeof useFrame>; hint?: Step | null; demo?: Step | null; /** What the hand shows while a rule is being learned. */ coach?: Coach | null; teach?: boolean; finished?: Finished }) {
  const numbers = useStore((d) => d.settings.numbers);
  const { board, u, slots, tray, wide } = layout;
  const t = useTheme();
  // Between the two, with some air to a long piece that stands upright.
  const line = tray.y - Math.min(10, (tray.y - board.y - board.h) / 2);
  // With a screen reader pieces are placed with taps: first the piece, then the cell.
  const taps = useReader();
  const s = useStrings();
  const said = useRef(c.game.log.length);
  useEffect(() => {
    const { log } = c.game;
    const made = log.slice(said.current);
    if (made.length) AccessibilityInfo.announceForAccessibility(made.map((n) => fill(s.paired, { n })).join('. '));
    said.current = log.length;
  }, [c.game, s]);
  const g = c.game;
  // One set of values for each piece in the tray. A piece that comes back with undo starts afresh.
  const motions = useRef(new Map<number, Motion>());
  const next = new Map<number, Motion>();
  for (const p of g.tray) if (p) next.set(p.id, motions.current.get(p.id) ?? newMotion());
  motions.current = next;
  // At the start the pieces are dealt one after the other.
  const dealt = useRef(false);
  useEffect(() => void (dealt.current = true), []);
  const demo = coach?.do === 'put' ? coach.step : shown;
  const demoSlot = coach?.do === 'put' ? coach.slot : demo ? g.tray.findIndex((p) => p?.kind === demo.kind) : -1;
  // Only the hand that shows the way has to know.
  const holds = useHover(c.hover, (h) => !!demo && !!h);
  return (
    <>
      <View style={{ position: 'absolute', left: board.x, top: board.y }}>
        <Board g={g} u={u} live={c.hover} hint={hint?.cells ?? null} cutting={c.cutting} numbers={numbers} fx={c.fx} teach={teach} finished={finished} onCut={c.onCut} onCell={taps ? c.onCell : undefined} />
      </View>
      {!wide && !finished && line - board.y - board.h >= 6 && <View style={{ position: 'absolute', left: board.x, top: line, width: board.w, height: 2, borderRadius: 1, backgroundColor: t.line }} />}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {demo && demoSlot >= 0 && !holds && (
          <Demo
            key={`${demoSlot} ${demo.cells.join()}`}
            piece={g.tray[demoSlot]!}
            rect={slots[demoSlot]!}
            layout={layout}
            to={{ x: Math.min(...demo.cells.map((q) => q % g.w)), y: Math.min(...demo.cells.map((q) => Math.floor(q / g.w))) }}
          />
        )}
        {coach?.do === 'turn' && <TapHere key={`turn ${coach.slot}`} x={slots[coach.slot]!.x + slots[coach.slot]!.w / 2} y={slots[coach.slot]!.y + slots[coach.slot]!.h / 2} />}
        {coach?.do === 'cut' && <TapHere key={`cut ${coach.step.cells[0]}`} x={board.x + ((coach.step.cells[0]! % g.w) + 0.5) * u} y={board.y + (Math.floor(coach.step.cells[0]! / g.w) + 0.5) * u} />}
        {g.tray.map((p, i) => p && <PieceFace key={p.id} piece={p} rect={slots[i]!} u={u} fits={isNext(g, i) && fitsAnywhere(g, p)} ring={(p.kind === hint?.kind && isNext(g, i)) || i === c.picked} motion={next.get(p.id)!} />)}
      </View>
      {g.tray.map(
        (p, i) =>
          p && (
            <TrayPiece
              key={p.id}
              piece={p}
              slot={i}
              rect={slots[i]!}
              layout={layout}
              fits={isNext(g, i) && fitsAnywhere(g, p)}
              waits={!isNext(g, i)}
              motion={next.get(p.id)!}
              wait={dealt.current ? 0 : 140 + i * 75}
              onGrab={c.onGrab}
              onWait={c.onWait}
              onHover={c.onHover}
              onDrop={c.onDrop}
              onLand={c.onLand}
              onTurn={c.onTurn}
              picked={i === c.picked}
              onPick={taps ? c.onPick : undefined}
            />
          ),
      )}
    </>
  );
}

export function Scissors({ c, now, quiet, round }: { c: Controller; /** They are what the player needs next. */ now?: boolean; /** The hand shows the way, so they only move when they are needed. */ quiet?: boolean; /** Below the tray, with the other helps. */ round?: boolean }) {
  const s = useStrings();
  const idle = useIdle(c);
  const same = { label: s.scissors, active: c.cutting, nudge: (now || (idle && !quiet) || c.state === 'stuck') && !c.cutting, disabled: c.game.snips === 0 || c.state === 'won' || c.state === 'over', onPress: () => c.setCutting(!c.cutting) };
  if (round) return <HelpBtn kind="scissors" word={c.cutting ? s.cancel : s.scissors} left={c.game.snips} {...same} />;
  return <IconBtn name="scissors" tool badge={`×${c.game.snips}`} {...same} />;
}
