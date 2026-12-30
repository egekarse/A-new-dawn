import type { EdgeInsets } from 'react-native-safe-area-context';

export type Rect = { x: number; y: number; w: number; h: number };

export type GameLayout = {
  wide: boolean;
  u: number;
  board: Rect;
  /** Header row with the buttons. */
  head: Rect;
  /** Score or tip, then the used shapes. */
  info: Rect;
  tray: Rect;
  /** The round help buttons below the tray. Null on low screens, where they stand in the header. */
  help: Rect | null;
  /** The scissors right above the board. Null where they would make the board much smaller, and beside a board: then they stand next to the title. */
  tool: Rect | null;
  slots: Rect[];
  /** Tray pieces are drawn at this share of their board size. */
  rest: number;
};

const GAP = 12;
const HEAD = 48;
/** A round button with its word. */
const HELP = 86;
/** On a screen lower than this the board would lose a quarter of its size to the help buttons. */
const TALL = 640;
/** The scissors and the air below them. */
const TOOL = 46;
const TOOL_AIR = 10;

/**
 * Places everything on the game screen by hand, so the tray knows where the board is without measuring.
 * The tray goes below the board or beside it, whichever leaves the board larger.
 */
export function gameLayout(W: number, H: number, inset: EdgeInsets, cols: number, rows: number, slots: number, infoMin: number, infoMax = infoMin, helps = false, tool = false): GameLayout {
  const side = Math.max(16, Math.min(28, W * 0.045));
  const left = inset.left + side;
  const right = W - inset.right - side;
  const top = inset.top + 10;
  const bottom = H - inset.bottom - 10;
  const w = right - left;
  const h = bottom - top;
  const all = h - HEAD - infoMin - GAP * 3;
  // Below: the tray is 3 cells high at rest scale, plus air.
  const fit = (room: number, air = 2.1) => Math.floor(Math.min(w / cols, 96, room / (rows + air)));
  const most = fit(all);
  const over = tool && fit(all - TOOL - TOOL_AIR) >= most * 0.88 ? TOOL + TOOL_AIR : 0;
  const below = fit(all - over);
  // Above the help buttons the tray gets only as high as its pieces are, which the width of their places limits too. Five or more lie in two rows.
  const snug = slots > 4 ? 2.8 : slots > 3 ? 2 : Math.max(1.65, Math.min(2, cols / slots));
  const under = fit(all - over - HELP - GAP, snug);
  // It goes by the screen alone, so that the buttons don't change their place from one level to the next.
  const low = helps && h >= TALL;
  const free = all - over - (low ? HELP + GAP : 0);
  // Beside: five header buttons, one of them wide, need this much.
  const panelMin = 286;
  const beside = Math.floor(Math.min(h / rows, (w - panelMin - 28) / cols, 96));
  const wide = beside > most;

  if (!wide) {
    const u = low ? under : below;
    const bw = u * cols;
    const bh = u * rows;
    const trayH = Math.min(free - bh, u * 2.9);
    // Room that is left on tall phones goes to the info first, then evenly around the board and the tray.
    const spare0 = Math.max(0, free - bh - trayH);
    const infoHeight = infoMin + Math.min(infoMax - infoMin, spare0);
    const spare = spare0 - (infoHeight - infoMin);
    const boardY = top + HEAD + GAP + infoHeight + GAP + spare * 0.3 + over;
    const colW = Math.min(w, Math.max(bw, 420));
    const colX = left + (w - colW) / 2;
    const tray = { x: colX, y: boardY + bh + GAP + spare * 0.4, w: colW, h: trayH };
    return {
      wide,
      u,
      board: { x: left + (w - bw) / 2, y: boardY, w: bw, h: bh },
      head: { x: colX, y: top, w: colW, h: HEAD },
      info: { x: colX, y: top + HEAD + GAP, w: colW, h: infoHeight },
      tray,
      help: low ? { x: colX, y: bottom - HELP, w: colW, h: HELP } : null,
      tool: over ? { x: colX, y: boardY - over, w: colW, h: TOOL } : null,
      ...deal(tray, slots, u),
    };
  }

  const u = beside;
  const bw = u * cols;
  const bh = u * rows;
  const panelW = Math.min(420, w - bw - 28);
  const total = bw + 28 + panelW;
  const x0 = left + (w - total) / 2;
  const px = x0 + bw + 28;
  const y0 = top + (h - bh) / 2;
  const ph = Math.max(bh, Math.min(h, 420));
  const py = top + (h - ph) / 2;
  const room = ph - HEAD - infoMin - GAP * 2;
  const side2 = helps && room - HELP - GAP >= Math.min(170, u * 2.4);
  const foot = side2 ? HELP + GAP : 0;
  const trayH = Math.min(room - foot, u * 2.9, 230);
  const tray = { x: px, y: py + ph - foot - trayH, w: panelW, h: trayH };
  return {
    wide,
    u,
    board: { x: x0, y: y0, w: bw, h: bh },
    head: { x: px, y: py, w: panelW, h: HEAD },
    info: { x: px, y: py + HEAD + GAP, w: panelW, h: ph - HEAD - trayH - foot - GAP * 2 },
    tray,
    help: side2 ? { x: px, y: py + ph - HELP, w: panelW, h: HELP } : null,
    tool: null,
    ...deal(tray, slots, u),
  };
}

const restScale = (slotW: number, slotH: number, u: number) => Math.min(0.84, (slotW * 0.84) / (3 * u), (slotH * 0.86) / (3 * u));

/** Shares the tray between the pieces: one row, or two when that lets them be drawn larger. */
function deal(r: Rect, n: number, u: number): { slots: Rect[]; rest: number } {
  let best = { slots: [] as Rect[], rest: 0 };
  for (const rows of n > 3 ? [1, 2] : [1]) {
    const cols = Math.ceil(n / rows);
    const w = r.w / cols;
    const h = r.h / rows;
    const rest = restScale(w, h, u);
    if (rest <= best.rest) continue;
    const slots = Array.from({ length: n }, (_, i) => {
      const line = Math.floor(i / cols);
      const short = line === rows - 1 ? (rows * cols - n) * w : 0;
      return { x: r.x + (i % cols) * w + short / 2, y: r.y + line * h, w, h };
    });
    best = { slots, rest };
  }
  return best;
}
