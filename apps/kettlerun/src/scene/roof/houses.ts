/** The houses that are walked on: slopes of tiles towards the camera or along the way, and the walls under them. */
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { type Model, random } from "../../look/kit";
import { moss, type Stock, window } from "./stock";
import { flue } from "./stacks";
import { caps, pantiles, ridge } from "./tiles";

/** Depth of a house whose verge faces the camera. */
const FRONT = 2.1;
const BACK = -6.4;
/** A roof that falls towards the camera: how far, and how much. */
const EAVES = 3.3;
const FALL = 0.78;
/** Plaster of the gables; the first two slopes are one house. */
const HUES = [0, 0, 0, 1, 3, 2, 1];

/** Lumpy bricks where the plaster has come off. */
function bare(
  model: Model,
  s: Stock,
  x: number,
  y: number,
  z: number,
  r: number,
  seed: number,
): void {
  const luck = random(seed);
  const rows = Math.ceil((r * 2) / 0.36);
  for (let j = 0; j < rows; j++) {
    const h = ((j + 0.5) / rows) * 2 - 1;
    const half = r * 1.3 * Math.sqrt(1 - h * h) * (0.7 + 0.5 * luck());
    for (let k = -half + (j % 2) * 0.4; k < half; k += 0.84)
      model
        .flat(luck() < 0.2 ? s.soot : s.brick)
        .box([x + k, y + h * r, z + 0.01 + luck() * 0.02], [0.39, 0.155, 0.05], 0.025);
  }
}

/** A half round gutter along x with its brackets; `y` is its rim. */
export function gutter(
  model: Model,
  s: Stock,
  x0: number,
  x1: number,
  y: number,
  z: number,
  r: number,
): void {
  const m = model.round(s.zinc);
  const ring = (x: number, k: number): V3[] =>
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = Math.PI + (i / 12) * Math.PI;
      return [x, y - 0.04 + Math.sin(a) * k, z + Math.cos(a) * k];
    });
  m.grid([ring(x1, r), ring(x0, r)]);
  m.grid([ring(x0, r - 0.05), ring(x1, r - 0.05)]);
  for (const k of [-1, 1])
    m.pipe(
      [
        [x0, y - 0.055, z + k * r],
        [x1, y - 0.055, z + k * r],
      ],
      0.055,
      8,
    );
  for (const x of [x0, x1]) model.flat(s.zinc).face(ring(x, r), [x === x0 ? -1 : 1, 0, 0]);
  // Seams where the lengths are soldered.
  for (let x = x0 + 1.3; x < x1 - 0.4; x += 2.6)
    m.grid([ring(x + 0.09, r + 0.025), ring(x - 0.09, r + 0.025)]);
}

/** A roof whose ridge runs along x at height `y`: the way goes over its ridge tiles. */
export function longRoof(
  model: Model,
  s: Stock,
  x: number,
  w: number,
  y: number,
  base: number,
  seed: number,
): void {
  const luck = random(seed);
  const low = y - 0.5 - (EAVES - 0.4) * FALL;
  const plaster = model.flat(s.plasters[seed % s.plasters.length]!);
  const wall = EAVES - 0.45;
  // Body, closed at both sides up to the ridge.
  const half = w / 2;
  plaster.prism(
    [
      [wall, base],
      [wall, low - 0.15],
      [0.35, y - 1.05],
      [-0.35, y - 1.05],
      [-3.6, y - 3.4],
      [-3.6, base],
    ],
    [x + half, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
    half,
  );
  const l = Math.hypot(1, FALL);
  const down: V3 = [0, -FALL / l, 1 / l];
  pantiles(model, s, {
    at: [x + w, y - 0.42, 0.42],
    across: [-1, 0, 0],
    down,
    wide: w,
    long: (EAVES - 0.4) * l,
    seed: seed * 31,
    moss: 0.3,
  });
  ridge(model, s, x, x + w, y, 0, seed * 17);
  // Behind it goes down the same way: only for its shade.
  model.flat(s.farTiles[0]!).face(
    [
      [x, y - 0.5, -0.4],
      [x + w, y - 0.5, -0.4],
      [x + w, y - 3.4, -3.8],
      [x, y - 3.4, -3.8],
    ],
    [0, 1, -1],
  );
  gutter(model, s, x + 0.05, x + w - 0.05, low - 0.05, EAVES + 0.3, 0.34);
  model.flat(s.beam).box([x + half, low - 0.12, EAVES - 0.12], [half - 0.02, 0.2, 0.08], 0.02);
  for (let k = x + 2.4 + luck() * 2; k < x + w - 2; k += 5.4 + luck() * 2.4)
    window(model, s, [k, low - 4.3, wall], 1.7, 2.6, { lit: luck() < 0.7, shutters: seed % 3 });
}

/** A slope along the way: its verge and its gable face the camera. */
export function gableRoof(
  model: Model,
  s: Stock,
  { x, w, y0, y1, base }: Level["ramps"][number],
  seed: number,
): void {
  const luck = random(seed);
  const rise = (y1 - y0) / w;
  const l = Math.hypot(1, rise);
  const up = y1 > y0;
  const wide = FRONT + 0.3 - BACK;
  pantiles(model, s, {
    // Down is to the left on a slope that rises to the right.
    at: up ? [x + w, y1, FRONT + 0.3] : [x, y0, BACK],
    across: up ? [0, 0, -1] : [0, 0, 1],
    down: up ? [-1 / l, -rise / l, 0] : [1 / l, rise / l, 0],
    wide,
    long: w * l,
    seed: seed * 13,
    crest: up ? FRONT + 0.3 : -BACK,
    moss: 0.22,
  });
  const plaster = model.flat(s.plasters[HUES[seed % HUES.length]!]!);
  const middle = (FRONT + BACK) / 2;
  const edge = (drop: number): [number, number][] => [
    [x + 0.02, y0 - drop],
    [x + w - 0.02, y1 - drop],
  ];
  plaster.prism(
    [[x + 0.02, base], ...edge(0.42), [x + w - 0.02, base]],
    [0, 0, middle],
    [1, 0, 0],
    [0, 1, 0],
    (FRONT - BACK) / 2,
  );
  // The verge: a bed of lime under the tiles, a board under it.
  const board = (
    drop: number,
    high: number,
    z: number,
    thick: number,
    m: ReturnType<Model["flat"]>,
  ): void =>
    m.prism(
      [...edge(drop + high), ...edge(drop).toReversed()],
      [0, 0, z],
      [1, 0, 0],
      [0, 1, 0],
      thick,
    );
  board(0.3, 0.16, FRONT + 0.14, 0.13, model.flat(s.mortar));
  board(0.46, 0.5, FRONT + 0.12, 0.07, model.flat(s.beam));
  board(0.94, 0.1, FRONT + 0.1, 0.1, model.flat(s.beam));
  // Ends of the purlins.
  for (const t of [0.12, 0.5, 0.88])
    model
      .flat(s.beam)
      .box([x + w * t, y0 + (y1 - y0) * t - 1.24, FRONT + 0.25], [0.2, 0.22, 0.36], 0.04);
  const high = up ? x + w - 3.1 : x + 3.1;
  const top = Math.max(y0, y1);
  window(model, s, [high, top - 5.6, FRONT], 1.7, 2.3, { shutters: seed % 3 });
  window(model, s, [up ? x + w * 0.36 : x + w * 0.64, top - 9.6, FRONT], 1.6, 2.3, {
    lit: luck() < 0.6,
    shutters: (seed + 1) % 3,
  });
  bare(model, s, x + w * (up ? 0.44 : 0.56), (y0 + y1) / 2 - 2.6, FRONT, 0.8, seed);
  bare(model, s, x + w * (up ? 0.86 : 0.14), top - 8, FRONT, 1.1, seed + 5);
}

/** Broad caps on a gable's top, and what is under them. */
export function gableTop(
  model: Model,
  s: Stock,
  x: number,
  w: number,
  y: number,
  base: number,
): void {
  model
    .flat(s.plasters[HUES[0]!]!)
    .box(
      [x + w / 2, (y - 0.5 + base) / 2, (FRONT + BACK) / 2],
      [w / 2, (y - 0.5 - base) / 2, (FRONT - BACK) / 2],
    );
  model.flat(s.mortar).box([x + w / 2, y - 0.5, FRONT + 0.02], [w / 2 + 0.03, 0.3, 0.2], 0.08);
  caps(model, s, x, x + w, y, BACK, FRONT + 0.36);
  // An iron anchor in the gable, as a star.
  const iron = model.flat(s.iron);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.3;
    iron.prism(
      [
        [-0.55, -0.06],
        [0.55, -0.06],
        [0.55, 0.06],
        [-0.55, 0.06],
      ],
      [x + w / 2, y - 2, FRONT + 0.08],
      [Math.cos(a), Math.sin(a), 0],
      [-Math.sin(a), Math.cos(a), 0],
      0.04,
    );
  }
}

/** A gutter that is stood on: full of moss and leaves, on brackets from the wall behind it. */
export function perch(
  model: Model,
  s: Stock,
  x: number,
  w: number,
  y: number,
  left: number,
  right: number,
  base: number,
): void {
  const luck = random(Math.floor(x * 3));
  const wall = -1.35;
  gutter(model, s, x, x + w, y, 0, 0.72);
  model.flat(s.moss).box([x + w / 2, y - 0.16, 0], [w / 2 - 0.04, 0.05, 0.66]);
  for (let i = 0; i < 9; i++)
    moss(
      model,
      s,
      [x + 0.3 + (w - 0.6) * luck(), y - 0.13, (luck() - 0.5) * 1],
      0.24,
      i + Math.floor(x),
    );
  const iron = model.round(s.iron);
  for (const t of [0.14, 0.86]) {
    const k = x + w * t;
    iron.pipe(
      [
        [k, y - 0.1, 0.78],
        [k, y - 0.55, 0.62],
        [k, y - 0.84, 0],
        [k, y - 0.6, -0.7],
        [k, y - 0.5, wall],
      ],
      0.055,
      8,
    );
    iron.pipe(
      [
        [k, y - 0.84, 0],
        [k, y - 1.9, wall],
      ],
      0.05,
      8,
    );
  }
  model.round(s.zinc).pipe(
    [
      [x + w - 0.5, y - 0.7, 0],
      [x + w - 0.5, y - 1.5, -0.1],
      [x + w - 0.5, y - 2.3, -1],
      [x + w - 0.5, base, -1],
    ],
    0.2,
    12,
  );
  // The low house behind: a wall, and its roof going up and away.
  const middle = (left + right) / 2;
  const half = (right - left) / 2;
  model
    .flat(s.plasters[3]!)
    .box([middle, (y - 0.3 + base) / 2, wall - 2], [half, (y - 0.3 - base) / 2, 2]);
  const l = Math.hypot(1, 0.7);
  pantiles(model, s, {
    at: [right, y + 2.9, -5.4],
    across: [-1, 0, 0],
    down: [0, -0.7 / l, 1 / l],
    wide: right - left,
    long: 4.4 * l,
    seed: Math.floor(x),
    moss: 0.4,
    tiles: s.farTiles,
  });
  window(model, s, [middle - half * 0.35, y - 4.4, wall], 1.6, 2.2, { shutters: 1 });
}

/** Home: a deck of boards behind the ridge at x, and the kitchen's dormer with its lamps on. */
export function home(model: Model, s: Stock, x: number, y: number): void {
  const luck = random(9);
  const boards = model.flat(s.boards);
  for (let i = 0; i < 5; i++)
    boards.box(
      [x + (luck() - 0.5) * 0.12, y - 0.13 - luck() * 0.02, -2.7 - i * 0.44],
      [5.4, 0.07, 0.2],
      0.025,
    );
  const beam = model.flat(s.beam);
  for (const k of [-4.6, 0, 4.6]) beam.box([x + k, y - 1.6, -3.6], [0.14, 1.4, 1], 0.03);
  const [wall, half, eaves] = [-4.9, 3.9, 4.3];
  model.flat(s.plasters[0]!).prism(
    [
      [-half, -4],
      [half, -4],
      [half, eaves],
      [0, eaves + 2.9],
      [-half, eaves],
    ],
    [x, y, wall - 2],
    [1, 0, 0],
    [0, 1, 0],
    2,
  );
  for (const k of [-1, 1]) {
    const l = Math.hypot(half + 0.7, 3.4);
    const down: V3 = [(k * (half + 0.7)) / l, -3.4 / l, 0];
    pantiles(model, s, {
      at: [x, y + eaves + 3.3, k > 0 ? wall - 4 : wall + 0.55],
      across: [0, 0, k],
      down,
      wide: 4.55,
      long: l,
      seed: 90 + k,
      moss: 0.2,
    });
    // Boards along the gable.
    beam.prism(
      [
        [0, 3.02],
        [k * (half + 0.62), -0.32],
        [k * (half + 0.62), -0.8],
        [0, 2.5],
      ],
      [x, y + eaves, wall + 0.42],
      [1, 0, 0],
      [0, 1, 0],
      0.07,
    );
    window(model, s, [x + k * 1.95, y + 0.9, wall], 2.1, 2.7);
  }
  caps(model, s, x - 0.6, x + 0.6, y + eaves + 3.5, wall - 4, wall + 0.65);
  window(model, s, [x, y + eaves + 0.35, wall], 0.9, 1.0);
  model.flat(s.brick).box([x + 2.7, y + 7, wall - 2.4], [1, 2, 0.8], 0.05);
  model.flat(s.pale).box([x + 2.7, y + 9.12, wall - 2.4], [1.15, 0.14, 0.95], 0.05);
  for (const k of [-0.5, 0.5]) flue(model, s, x + 2.7 + k, y + 9.2, wall - 2.4, 0.34, 1.3);
}
