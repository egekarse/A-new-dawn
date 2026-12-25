/** All lengths are millimetres. */
export type How = 'tape' | 'listed' | 'span' | 'thumb' | 'pace' | 'paper' | 'card' | 'ruler' | 'guess';

/**
 * A length with an honest range. The true value should lie inside mm ± err
 * about nine times out of ten.
 */
export type Measure = {
  mm: number;
  err: number;
  how: How;
  /** How many hand spans, thumbs or paces were counted, when it was measured that way. */
  count?: number;
  /** How many times it was counted. One count alone can be one off without anybody noticing. */
  times?: number;
};

export type Turn = 'any' | 'tilt' | 'upright';

export type Dims = { w: Measure; d: Measure; h: Measure };

export type ItemKind = 'sofa' | 'fridge' | 'wardrobe' | 'table' | 'mattress' | 'washer' | 'tv' | 'bag' | 'box';

export type Item = Dims & {
  id: string;
  name: string;
  kind: ItemKind;
  turn: Turn;
  /** "Diagonal depth" from a sofa listing. Lets the solver use the tip-and-swing move. */
  diag?: Measure;
  /** What comes off (legs, doors, handles) and how much shorter each side gets. */
  strip?: { w?: number; d?: number; h?: number };
  createdAt: number;
};

export type PlaceKind = 'opening' | 'lift' | 'corner' | 'stairs' | 'spot' | 'boot' | 'bag';

/** Which measurements a place of each kind has. */
export const PLACE_FIELDS = {
  opening: ['w', 'h'],
  lift: ['dw', 'dh', 'w', 'd', 'h'],
  corner: ['a', 'b', 'h'],
  stairs: ['w', 'l', 'h'],
  spot: ['w', 'd', 'h'],
  boot: ['dw', 'dh', 'w', 'd', 'h'],
  bag: ['w', 'd', 'h'],
} as const satisfies Record<PlaceKind, readonly string[]>;

export type Field = 'w' | 'd' | 'h' | 'dw' | 'dh' | 'a' | 'b' | 'l';

export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  m: Partial<Record<Field, Measure>>;
  /** Air to leave on each side of a spot, in mm. */
  air?: number;
  /** Things may lie on any side here (a shelf, a cupboard). */
  free?: boolean;
  /** An example place that somebody has changed: theirs now, and kept when the example goes. */
  own?: boolean;
  createdAt: number;
};

/** A single saved length: a window, a shelf, a child's foot. */
export type Note = { id: string; name: string; m: Measure; createdAt: number };

export type Status = 'fits' | 'snug' | 'unsure' | 'no';

export type Move =
  | 'asis' // as it stands
  | 'quarter' // turned a quarter, still upright
  | 'side' // laid on its side or back
  | 'end' // stood on its end
  | 'tilt' // tilted in the opening
  | 'hook' // tipped back and swung in, sofa style
  | 'lean' // leaning inside a closed space
  | 'cross' // corner to corner in all three directions
  | 'swing' // swung round a corner
  | 'raise'; // one end raised while turning a corner

export type Mat3 = [number, number, number, number, number, number, number, number, number];

export type Pose = {
  move: Move;
  /** Rotation from item axes (w, h, d) to world axes (x across, y up, z along). */
  R: Mat3;
  /** Lean angle in degrees when the move has one. */
  angle: number;
  /** Outer size of the item in this pose along x, y, z. */
  ext: [number, number, number];
};

export type PartResult = {
  part: 'through' | 'inside' | 'turn';
  margin: number;
  low: number;
  high: number;
  pose: Pose;
  /** Height it takes to stand it up inside, when it has to come in lying down. */
  stand?: number;
};

export type StepResult = {
  placeId: string;
  status: Status;
  /** Spare room in mm at the measured values, and at the worst and best end of every range. */
  margin: number;
  low: number;
  high: number;
  parts: PartResult[];
  /** Index into parts of the one that decides the result. */
  deciding: number;
  /** The measurement that blurs the answer most, and how much of the blur it causes (0 to 1). */
  blur?: { on: 'item' | 'place'; field: string; share: number };
};
