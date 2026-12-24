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
  slots: Rect[];
  /** Tray pieces are drawn at this share of their board size. */
  rest: number;
};

const GAP = 12;
const HEAD = 46;

/**
 * Places everything on the game screen by hand, so the tray knows where the board is without measuring.
 * Tall screens stack; wide and nearly square ones (tablets, unfolded phones) put the tray beside the board.
 */
export function gameLayout(W: number, H: number, inset: EdgeInsets, cols: number, rows: number, slots: number, infoHeight: number): GameLayout {
  const side = Math.max(16, Math.min(28, W * 0.045));
  const left = inset.left + side;
  const right = W - inset.right - side;
  const top = inset.top + 10;
  const bottom = H - inset.bottom - 10;
  const wide = right - left > (bottom - top) * 0.82;

  if (!wide) {
    const w = right - left;
    const free = bottom - top - HEAD - infoHeight - GAP * 3;
    // The tray is 3 cells high at rest scale, plus air.
    const u = Math.floor(Math.min(w / cols, 76, free / (rows + 2.1)));
    const bw = u * cols;
    const bh = u * rows;
    const trayH = Math.min(free - bh, u * 2.9);
    const spare = Math.max(0, free - bh - trayH);
    const boardY = top + HEAD + GAP + infoHeight + GAP + spare * 0.35;
    const colW = Math.min(w, Math.max(bw, 420));
    const colX = left + (w - colW) / 2;
    const tray = { x: colX, y: boardY + bh + GAP + spare * 0.3, w: colW, h: trayH };
    return {
      wide,
      u,
      board: { x: left + (w - bw) / 2, y: boardY, w: bw, h: bh },
      head: { x: colX, y: top, w: colW, h: HEAD },
      info: { x: colX, y: top + HEAD + GAP, w: colW, h: infoHeight },
      tray,
      slots: row(tray, slots),
      rest: restScale(tray.w / slots, trayH, u),
    };
  }

  const h = bottom - top;
  const panelMin = 250;
  const u = Math.floor(Math.min(h / rows, (right - left - panelMin - 28) / cols, 96));
  const bw = u * cols;
  const bh = u * rows;
  const panelW = Math.min(420, right - left - bw - 28);
  const total = bw + 28 + panelW;
  const x0 = left + (right - left - total) / 2;
  const px = x0 + bw + 28;
  const y0 = top + (h - bh) / 2;
  const ph = Math.max(bh, Math.min(h, 420));
  const py = top + (h - ph) / 2;
  const trayH = Math.min(ph - HEAD - infoHeight - GAP * 2, u * 2.9, 230);
  const tray = { x: px, y: py + ph - trayH, w: panelW, h: trayH };
  return {
    wide,
    u,
    board: { x: x0, y: y0, w: bw, h: bh },
    head: { x: px, y: py, w: panelW, h: HEAD },
    info: { x: px, y: py + HEAD + GAP, w: panelW, h: ph - HEAD - trayH - GAP * 2 },
    tray,
    slots: row(tray, slots),
    rest: restScale(panelW / slots, trayH, u),
  };
}

const row = (r: Rect, n: number): Rect[] => Array.from({ length: n }, (_, i) => ({ x: r.x + (r.w / n) * i, y: r.y, w: r.w / n, h: r.h }));

const restScale = (slotW: number, slotH: number, u: number) => Math.min(0.72, (slotW * 0.84) / (3 * u), (slotH * 0.86) / (3 * u));
