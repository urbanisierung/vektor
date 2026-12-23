/** The Second Thursday, broken in two on the sand, and everything that is still aboard. */
import type { V3 } from "@vektor/shell";
import type { Level, Piece, Site } from "../kit";
import { bar, box, cloth, jobFor, type Luck, pole, type Tool } from "../kit/props-wood";

export const tool = (
  site: Site,
  piece: Piece,
  name: string,
  size: number,
  level?: Level,
): Tool => ({
  stock: site.stock(name, level).stand(piece.at, piece.yaw),
  size,
});

/** One side of a hull: `edge(x, t)` gives height and half breadth at height t (0 keel .. 1 deck). */
function side(
  { stock, size }: Tool,
  xs: readonly number[],
  edge: (x: number, t: number) => readonly [x: number, y: number, z: number],
  sign: number,
  rows: number,
  inner = false,
): void {
  const along = sign > 0 !== inner ? xs : xs.toReversed();
  const grid = Array.from({ length: rows + 1 }, (_, r) =>
    along.map((x): V3 => {
      const [px, y, z] = edge(x, r / rows);
      return [px, y, sign * (z - (inner ? 0.12 : 0))];
    }),
  );
  stock.grid(grid, (r, i) => [along[i]! / size, (r / rows) * 4]);
}

/** Heavy strakes proud of the planking, and weed and barnacles where the sea stood. */
function strakes(
  wood: Tool,
  pale: Tool,
  weed: Tool,
  xs: readonly number[],
  edge: (x: number, t: number) => readonly [x: number, y: number, z: number],
  sign: number,
  luck: Luck,
): void {
  const at = (x: number, t: number, out: number): V3 => {
    const [px, y, z] = edge(x, t);
    return [px, y, sign * (z + out)];
  };
  for (const t of [0.56, 0.78, 0.99])
    for (let i = 1; i < xs.length; i++)
      bar(wood, at(xs[i - 1]!, t, 0.03), at(xs[i]!, t, 0.03), 0.09, 0.2, 0.02);
  // The barnacle line.
  for (let x = xs[0]!; x < xs.at(-1)!; x += 0.22) {
    const t = 0.22 + 0.05 * luck();
    const s = 0.05 + 0.1 * luck();
    box(pale, at(x + luck() * 0.2, t + 0.04 * (luck() - 0.5), 0.02), [s * 1.6, s, 0.05], 0.015);
  }
  for (let x = xs[0]! + 0.4; x < xs.at(-1)!; x += 0.7 + luck()) {
    const top = at(x, 0.18 + 0.14 * luck(), 0.06);
    const long = 0.4 + luck() * 0.9;
    const wide = 0.1 + luck() * 0.22;
    cloth(weed, 2, 3, wide, long, (u, v): V3 => [
      top[0] + (u - 0.5) * wide * (1 - 0.6 * v),
      Math.max(0.02, top[1] - v * long),
      top[2] + sign * (0.02 + 0.12 * v * v),
    ]);
  }
}

const range = (from: number, to: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** Bent timbers standing where the planks are gone. */
function rib(wood: Tool, x: number, from: (t: number) => V3, luck: Luck): void {
  const top = 0.55 + 0.45 * luck();
  for (let i = 0; i < 5; i++) {
    const [a, b] = [from((i / 5) * top), from(((i + 1) / 5) * top)];
    bar(wood, [x, a[1], a[2]], [x, b[1], b[2]], 0.22 - i * 0.02, 0.2, 0.02);
  }
}

/** A tarred stay, thick enough to be seen from the beach. */
function stay(tar: Tool, a: V3, b: V3, sag = 0): void {
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
  bar(tar, a, mid, 0.07, 0.07, 0);
  bar(tar, mid, b, 0.07, 0.07, 0);
}

/** A sail that hangs, torn to strips. */
function rags(
  linen: Tool,
  a: V3,
  b: V3,
  drop: number | ((t: number) => number),
  luck: Luck,
  swell: V3 = [0, 0, 0.25],
): void {
  const strips = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.55));
  for (let i = 0; i < strips; i++) {
    const full = typeof drop === "number" ? drop : drop((i + 0.5) / strips);
    const long = full * (0.45 + 0.55 * luck()) * (luck() < 0.12 ? 0.25 : 1);
    const at = (t: number): V3 => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const tear = 0.2 * luck();
    cloth(linen, 2, 5, 0.6, long, (u, v): V3 => {
      const p = at((i + u * (1 - tear * v)) / strips);
      const out = Math.sin(v * 2.6) * (0.6 + 0.4 * Math.sin(i * 1.3 + u));
      return [p[0] + swell[0] * out, p[1] - long * v + swell[1] * out, p[2] + swell[2] * out];
    });
  }
}

// The ends rake outwards as the slabs of the simulation do; the stem comes to a point.
const bowEdge = (x: number, t: number): [number, number, number] => {
  const half = 0.85 + 2.15 * t ** 0.85;
  const sharp = x < -2 ? 1 - 0.55 * ((-x - 2) / 3) ** 2 : 1;
  return [(x / 5) * (3 + 2 * t), -0.2 + t * 5.7, half * sharp];
};

/** The bow half on her keel: flaring sides, a deck at 5.5 m, the stem at the west. */
export function fore(site: Site, piece: Piece): void {
  const { luck } = jobFor(site, piece);
  const wood = tool(site, piece, "timber", 1.2);
  const tar = tool(site, piece, "tarred", 1.6);
  const planks = tool(site, piece, "planks", 1.6);
  const pale = tool(site, piece, "stone", 0.5);
  const weed = tool(site, piece, "thatchMoss", 1.8);
  const iron = tool(site, piece, "iron", 0.5);
  const xs = range(-5, 5, 20);
  for (const s of [-1, 1]) {
    side(tar, xs, bowEdge, s, 6);
    side(planks, xs, (x, t) => bowEdge(x, 0.6 + 0.4 * t), s * 1.004, 4);
    strakes(wood, pale, weed, xs, bowEdge, s, luck);
    side(tar, xs, bowEdge, s, 6, true);
  }
  // Stem and the torn end.
  for (const end of [-5, 5]) {
    const at = (u: number, t: number): V3 => {
      const [px, y, half] = bowEdge(end, t);
      return [px, y, (u * 2 - 1) * half];
    };
    const rows = range(0, 1, 5).map((t) => range(0, 1, 6).map((u) => at(end < 0 ? u : 1 - u, t)));
    tar.stock.grid(rows, (r, i) => [i / 2, r]);
  }
  bar(wood, [bowEdge(-5, 0)[0], 0, 0], [-5.25, 6.6, 0], 0.35, 0.4, 0.05);
  bar(wood, [-5.1, 6.1, 0], [-8.6, 8, 0], 0.22, 0.24, 0.04);
  // Deck planks, ragged where she broke.
  for (let z = -2.85; z <= 2.9; z += 0.3) {
    const w = 1 - 0.55 * Math.max(0, (Math.abs(z) - 1.4) / 1.6) ** 2;
    box(planks, [(-5 * w + 4.7 + luck() * 0.5) / 2, 5.47, z], [5 * w + 4.7, 0.09, 0.27], 0.008);
  }
  for (let x = -4.4; x < 5; x += 1.5) box(wood, [x, 5.33, 0], [0.18, 0.2, 5.9], 0.02);
  for (let x = -4; x <= 4.8; x += 1.1) {
    box(wood, [x, 5.72, 2.9], [0.14, 0.45, 0.14], 0.02);
    if (luck() < 0.8) box(wood, [x + 0.5, 5.95, 2.92], [1.1, 0.1, 0.18], 0.02);
  }
  for (const x of [-2.6, 1.2])
    for (const s of [-1, 1])
      rib(wood, x, (t) => [0, bowEdge(0, t)[1], s * (bowEdge(0, t)[2] - 0.2)], luck);
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++)
      rib(wood, 5 + i * 0.35, (t) => [0, -0.2 + t * 5.4, s * (0.8 + 2 * t ** 0.85)], luck);
  // The cargo boom out over the pallet: what the windlass pulls.
  bar(wood, [-1, 5.5, -0.5], [-1, 9.4, -3.9], 0.3, 0.3, 0.05);
  stay(tar, [-1, 9.4, -3.9], [-1, 7.2, -3.97]);
  stay(tar, [-1, 9.4, -3.9], [3, 6.3, -1.4], 0.25);
  stay(tar, [-1, 9.4, -3.9], [-1, 13.2, -3.4], 0.1);
  pole(iron, [-1.2, 9.35, -3.95], [-0.8, 9.35, -3.95], 0.18, 0.18, 9, luck);
  // Far off: her shape.
  const far = tool(site, piece, "tarred", 1.6, "far");
  for (const s of [-1, 1]) side(far, range(-5, 5, 4), bowEdge, s, 2);
  box(far, [0, 5.4, 0], [9.6, 0.2, 5.6], 0);
}

/** The aft deck's height, as `deck` in the simulation. */
const deckY = (z: number): number => 2.4 + (2 * (z + 3.4)) / 5.8;

/** A side of the after half: from its foot to the deck's edge, bulging a little. */
const hullSide =
  (foot: number, top: number, high: number, bulge: number) =>
  (x: number, t: number): [number, number, number] => {
    const z = foot + (top - foot) * t + bulge * Math.sin(t * Math.PI);
    return [x, -0.2 + (high + 0.2) * t, Math.abs(z)];
  };

/** The after half, heeled, with her hold, hatch and open stern cabin. From the middle at x 8. */
export function aft(site: Site, piece: Piece): void {
  const { luck } = jobFor(site, piece);
  const wood = tool(site, piece, "timber", 1.2);
  const tar = tool(site, piece, "tarred", 1.6);
  const planks = tool(site, piece, "planks", 1.6);
  const pale = tool(site, piece, "stone", 0.5);
  const weed = tool(site, piece, "thatchMoss", 1.8);
  const iron = tool(site, piece, "iron", 0.5);
  const linen = tool(site, piece, "linen", 0.6);
  const xs = range(-8, 8, 24);
  const north = hullSide(-2.3, -3.4, 2.4, -0.2);
  const south = hullSide(3.6, 2.4, 4.4, 0.25);
  for (const [s, edge] of [
    [-1, north],
    [1, south],
  ] as const) {
    side(tar, xs, edge, s, 6);
    side(planks, xs, (x, t) => edge(x, 0.62 + 0.38 * t), s * 1.004, 3);
    strakes(wood, pale, weed, xs, edge, s, luck);
    side(tar, xs, edge, s, 6, true);
    for (let x = -7.2; x < 8; x += 1.6)
      rib(wood, x, (t) => [0, edge(0, t)[1], s * (edge(0, t)[2] - 0.22)], luck);
    for (let i = 0; i < 3; i++)
      rib(wood, 8.2 + i * 0.45, (t) => [0, edge(0, t)[1], s * edge(0, t)[2]], luck);
  }
  // The deck, plank by plank; x from the wreck's middle minus 8.
  const plank = (x0: number, x1: number, z: number, w: number): void =>
    bar(
      planks,
      [x0, deckY(z) - 0.06, z],
      [x1, deckY(z) - 0.06, z],
      w,
      0.09,
      0.008,
      [0, 0.945, -0.326],
    );
  for (let z = -3.25; z <= 2.3; z += 0.3) {
    const end = 5.6 + luck() * 0.8;
    if (z > -1.4 && z < 0.8) {
      plank(-8.2, -2.1, z, 0.28);
      plank(0.1, end, z, 0.28);
    } else plank(-8.2, end, z, 0.28);
  }
  for (let x = -7; x < 6; x += 1.7) {
    if (x > -2.6 && x < 0.6) continue;
    bar(wood, [x, deckY(-3.3) - 0.2, -3.3], [x, deckY(2.3) - 0.2, 2.3], 0.16, 0.18, 0.02);
  }
  // Coaming round the hatch.
  for (const z of [-1.36, 0.76]) box(wood, [-1, deckY(z) + 0.05, z], [2.5, 0.2, 0.14], 0.02);
  for (const x of [-2.16, 0.16])
    bar(wood, [x, deckY(-1.36) + 0.05, -1.36], [x, deckY(0.76) + 0.05, 0.76], 0.14, 0.2, 0.02);
  // The bulkheads: upright boards, box by box as the simulation has them.
  const wall = (x: number, z0: number, z1: number, y0: number, y1: number): void => {
    const n = Math.max(1, Math.round((z1 - z0) / 0.3));
    for (let i = 0; i < n; i++) {
      const w = (z1 - z0) / n;
      box(planks, [x - 8, (y0 + y1) / 2, z0 + w * (i + 0.5)], [0.3, y1 - y0, w - 0.01], 0.012);
    }
  };
  wall(0, -2.6, 3.2, -0.2, 2.2);
  wall(0, -2.8, -1, 2.2, 2.6);
  wall(0, -1, 0.45, 2.2, 2.85);
  wall(0, 0.45, 1.23, 2.2, 3.4);
  wall(0, 1.75, 2.9, 2.2, 3.8);
  wall(12, -2.6, 3.2, -0.2, 2.2);
  wall(12, -1.6, 2.6, 2.2, 3.2);
  // The fallen sail that keeps the sun off the hatch, on the spars it came down with.
  const top = deckY(1) + 2.3;
  bar(wood, [-3.4, top, -2.2], [-3.4, top, 2.2], 0.14, 0.14, 0.03);
  bar(wood, [-3.4, top, 2], [0.8, top, 2], 0.14, 0.14, 0.03);
  for (const [x, z] of [
    [-3.4, -2.1],
    [-3.4, 2],
    [0.7, 2],
  ] as const)
    bar(wood, [x, deckY(z) - 0.1, z], [x, top, z], 0.12, 0.12, 0.02);
  const west = (t: number): number => top - deckY(-2.1 + 4.2 * t) - 0.15;
  rags(linen, [-3.4, top, -2.1], [-3.4, top, 2.1], west, luck, [0.12, 0, 0]);
  rags(linen, [-3.4, top, 2], [0.6, top, 2], top - deckY(2) - 0.15, luck, [0, 0, 0.14]);
  // Stern post and rudder, fallen aslant.
  bar(wood, [8.6, -0.2, 0.6], [9.8, 4.8, -0.4], 0.4, 0.45, 0.06);
  box(tar, [10.3, 1.4, 1], [1.2, 2.6, 0.2], 0.03);
  for (const y of [0.8, 2]) box(iron, [10.3, y, 1], [1.3, 0.12, 0.24], 0.01);
  const far = tool(site, piece, "tarred", 1.6, "far");
  for (const [s, edge] of [
    [-1, north],
    [1, south],
  ] as const)
    side(far, range(-8, 8, 4), edge, s, 2);
  bar(far, [-8, 3.4, -0.5], [6, 3.4, -0.5], 6, 0.2, 0, [0, 0.945, -0.326]);
}

const lean = (style: number): number => (style >> 4) / 1000 - 8;

/** A round mast, tapering. The longer two carry a yard, and what is left of its sail. */
export function mast(site: Site, piece: Piece): void {
  const { luck } = jobFor(site, piece);
  const [thick, long] = piece.size;
  const wood = tool(site, piece, "timber", 1.2, "both");
  const iron = tool(site, piece, "iron", 0.5);
  const angle = lean(piece.style);
  const along = (d: number): V3 => [0, Math.cos(angle) * d, Math.sin(angle) * d];
  const [a, b] = [along(-long / 2), along(long / 2 + 0.2)];
  pole(wood, a, b, thick * 0.55, thick * 0.44, 10, luck);
  for (let d = -long / 2 + 1; d < long / 2; d += 2.2)
    pole(iron, along(d), along(d + 0.1), thick * 0.6, thick * 0.6, 10, luck, false);
  if (long < 4) {
    // Snapped off.
    for (let i = 0; i < 5; i++) {
      const [x, z] = [(luck() - 0.5) * thick * 0.6, (luck() - 0.5) * thick * 0.6];
      bar(
        wood,
        [b[0] + x, b[1] - 0.3, b[2] + z],
        [b[0] + x, b[1] + luck() * 0.8, b[2] + z],
        0.1,
        0.08,
      );
    }
    return;
  }
  const y = along(long * 0.18);
  const linen = tool(site, piece, "linen", 0.6, "both");
  const half = long * 0.3;
  bar(wood, [-half, y[1], y[2] - 0.4], [half, y[1] - 0.7, y[2] - 0.4], 0.18, 0.18, 0.04);
  rags(
    linen,
    [-half + 0.2, y[1] - 0.1, y[2] - 0.45],
    [-0.5, y[1] - 0.45, y[2] - 0.45],
    long * 0.3,
    luck,
    [0, 0, -0.5],
  );
  rags(
    linen,
    [0.5, y[1] - 0.5, y[2] - 0.45],
    [half * 0.7, y[1] - 0.8, y[2] - 0.45],
    long * 0.22,
    luck,
    [0, 0, -0.4],
  );
}

/** Style 0: the foremast's platform with what hangs over it; 1: the head of the mainmast. */
export function nest(site: Site, piece: Piece): void {
  const { luck } = jobFor(site, piece);
  const [w, , d] = piece.size;
  const planks = tool(site, piece, "planks", 1.6, "both");
  const wood = tool(site, piece, "timber", 1.2);
  const tar = tool(site, piece, "tarred", 1.6, "both");
  const n = Math.round(w / 0.24);
  for (let i = 0; i < n; i++)
    box(
      planks,
      [-w / 2 + ((i + 0.5) * w) / n, -0.05, 0],
      [w / n - 0.012, 0.09, d - luck() * 0.08],
      0.008,
    );
  for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) box(wood, [0, -0.15, z], [w, 0.12, 0.14], 0.02);
  if (piece.style >> 4 === 1) {
    // Stays from the perch to the deck: how it can hang there.
    const [bx, by, bz] = [piece.at[0], piece.at[1], piece.at[2]];
    const deck = (x: number, z: number): V3 => [x - bx + 300, deckY(z - 893) - by, z - bz];
    for (const [x, z] of [
      [-0.5, 890],
      [15.5, 890.2],
      [3, 895],
      [15, 895],
    ] as const)
      stay(tar, [0, -0.2, 0], deck(x, z), 0.35);
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
      bar(wood, [x, 0, d / 2 - 0.1], [x, 0.5, d / 2 - 0.1], 0.08, 0.08);
    }
    return;
  }
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    bar(wood, [x * 0.86, 0, z * 1], [x * 0.9, 0.85, z * 1.05], 0.07, 0.07);
    // Shrouds down to the deck's edge, and what holds the canvas.
    const foot: V3 = [x * 2.5, -8.5, 3.4 + z * 1.1];
    const head: V3 = [x * 0.9, 0, z * 0.9 - 0.35];
    stay(tar, head, foot);
    stay(tar, [x * 0.9, 0.85, z * 1.05], [x * 1.4, 2.7, z * 1.4 - 0.35]);
    // Ratlines between each pair.
    if (z < 0)
      for (let k = 1; k < 13; k++) {
        const t = k / 14;
        const at = (dz: number): V3 => [
          head[0] + (foot[0] - head[0]) * t,
          foot[1] * t,
          head[2] + dz + (foot[2] + (dz ? 2.2 : 0) - head[2] - dz) * t,
        ];
        bar(tar, at(0), at(1.8), 0.035, 0.035, 0);
      }
  }
  for (const x of [-1, 1]) bar(wood, [x * 0.9, 0.85, -1.05], [x * 0.9, 0.85, 1.05], 0.06, 0.08);
  // What is left of the topsail, over her head.
  const linen = tool(site, piece, "linen", 0.6, "both");
  cloth(linen, 8, 8, 2.8, 2.8, (u, v): V3 => [
    (u - 0.5) * 2.8,
    2.74 -
      0.2 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) -
      (u > 0.85 ? (u - 0.85) * 4 * v : 0),
    (v - 0.5) * 2.8 - 0.35,
  ]);
  bar(wood, [-1.5, 2.76, -1.75], [1.5, 2.76, -1.75], 0.1, 0.1, 0.02);
}

/** The windlass house: boards on three sides and above; open below towards the hold. From the deck. */
export function house(site: Site, piece: Piece): void {
  const planks = tool(site, piece, "planks", 1.6);
  const wood = tool(site, piece, "timber", 1.2);
  const roof = 2.88;
  for (let z = -1.0; z <= 1.0; z += 0.32) box(planks, [-1.1, 1.4, z], [0.18, 2.8, 0.31], 0.012);
  for (const s of [-1.15, 1.15])
    for (let x = -1.06; x <= 1.0; x += 0.32) box(planks, [x, 1.4, s], [0.31, 2.8, 0.14], 0.012);
  for (let z = -1.1; z <= 1.15; z += 0.32) box(planks, [0, roof, z], [2.5, 0.14, 0.31], 0.012);
  // A low pitched cap, and the frames of her windows.
  const tar = tool(site, piece, "tarred", 1.6);
  for (const s of [-1, 1])
    for (let x = -1.35; x <= 1.35; x += 0.3)
      bar(tar, [x, roof + 0.42, 0], [x, roof + 0.06, s * 1.38], 0.29, 0.06, 0.008);
  for (const s of [-1.23, 1.23]) {
    for (const x of [-0.55, 0.45]) box(tar, [x, 1.85, s], [0.6, 0.55, 0.04], 0.008);
    for (const y of [1.55, 2.15]) box(wood, [-0.05, y, s], [1.9, 0.08, 0.1], 0.015);
  }
  for (let z = -1.0; z <= 1.0; z += 0.32) box(planks, [1.1, 2.27, z], [0.1, 1.06, 0.31], 0.01);
  for (const x of [-1.1, 1.1])
    for (const z of [-1.15, 1.15]) box(wood, [x, 1.45, z], [0.2, 2.9, 0.2], 0.03);
  // The cheeks that carry the wheel.
  for (const z of [-0.85, 0.85]) box(wood, [0, 0.85, z], [0.3, 1.8, 0.16], 0.02);
}

/** The lens's crate, its lid beside it, and straw. */
export function lensCrate(site: Site, piece: Piece): void {
  const wood = tool(site, piece, "planks", 1.6);
  for (const z of [-0.33, 0.33]) box(wood, [0, 0.28, z], [0.9, 0.54, 0.05], 0.01);
  for (const x of [-0.43, 0.43]) box(wood, [x, 0.28, 0], [0.05, 0.54, 0.62], 0.01);
  box(wood, [0.7, 0.04, 0.2], [0.7, 0.05, 0.6], 0.01);
  const straw = tool(site, piece, "wicker", 0.4);
  for (let i = 0; i < 90; i++) {
    const [x, z] = [Math.sin(i * 12.9) * 0.36, Math.sin(i * 7.7) * 0.25];
    const to: V3 = [
      x + Math.sin(i) * 0.22,
      0.56 + Math.sin(i * 3.1) * 0.05,
      z + Math.cos(i) * 0.22,
    ];
    bar(straw, [x, 0.42, z], to, 0.012, 0.012, 0);
  }
}

/** A sea chest to climb by: boards, corner irons. */
export function chest(site: Site, piece: Piece): void {
  const [w, h, d] = piece.size;
  const planks = tool(site, piece, "planks", 1.6);
  const wood = tool(site, piece, "timber", 1.2);
  const iron = tool(site, piece, "iron", 0.5);
  const n = Math.round(h / 0.27);
  for (let i = 0; i < n; i++)
    box(planks, [0, (h * (i + 0.5)) / n, 0], [w - 0.04, h / n - 0.012, d - 0.04], 0.015);
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
    for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) {
      box(wood, [x, h / 2, z], [0.1, h, 0.1], 0.015);
      box(iron, [x, h - 0.08, z], [0.13, 0.12, 0.13], 0.01);
    }
}
