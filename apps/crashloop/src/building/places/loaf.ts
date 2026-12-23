/** The Bread Room: a meeting room in a loaf of bread, freshly sliced. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { table, Tipped } from "../furnish";
import { Duty, type RoomKit } from "../kit";
import { shine } from "../lamps";
import { solid } from "./design";
import { neon } from "./signs";

/** Along the loaf, from its open end to the closed one, and the middle across. */
const [WEST, EAST, Z] = [0, 3.7, 0];
/** Where the open end stands. It looks north, at who comes in from the lobby. */
const [X0, Z0] = [10.42, 9.3];
const turn = ([x, y, z]: V3): V3 => [X0 - z, y, Z0 + x];
const on = (r: RoomKit, material: MaterialId): Mesher =>
  new Tipped(r.mesh(material), turn, () => false);
const HALF = 1.42;
/** Slices east of the loaf: distance from its end, and how far each one leans. */
const SLICES = [
  [0.34, 0],
  [0.86, 0.05],
  [1.4, 0.07],
] as const;
const THICK = 0.13;

export const loafSolids = [
  solid(X0 - 1.62, 0, Z0, X0 - 1.18, 2.9, Z0 + EAST),
  solid(X0 + 1.18, 0, Z0, X0 + 1.62, 2.9, Z0 + EAST),
  solid(X0 - 1.6, 0, Z0 + EAST - 0.25, X0 + 1.6, 2.9, Z0 + EAST + 1.75),
];

/** The outline of a slice from the floor over the top and down again: (z, y), `k` smaller. */
function outline(k: number): [number, number][] {
  const [w, h] = [1 - k / HALF, 1 - k / 2.9];
  const top = Array.from({ length: 27 }, (_, i): [number, number] => {
    const a = Math.PI + 0.42 - (i / 26) * (Math.PI + 0.84);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [
      1.62 * Math.sign(c) * Math.abs(c) ** 0.72 * w,
      (2.02 + 0.88 * Math.sign(s) * Math.abs(s) ** 0.8) * h,
    ];
  });
  const side = (s: number): [number, number][] =>
    [0, 0.5, 1, 1.45].map((y) => [s * HALF * w, y * h]);
  return [...side(-1), ...top, ...side(1).toReversed()];
}

const FULL = outline(0);
const SOFT = outline(0.035);
const CORE = outline(0.07);
const HOLLOW = outline(0.27);

/** A solid slice with its crust. `lean` tips it eastwards about its foot. */
function slice(r: RoomKit, x: number, lean: number): void {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const row = (points: readonly [number, number][], d: number): V3[] =>
    points.map(([z, y]) => [x + d * c + y * s, Math.max(0, y * c - d * s), Z + z]);
  const crust = on(r, r.m.crust);
  crust.grid([
    row(CORE, -THICK),
    row(SOFT, -THICK),
    row(FULL, -THICK + 0.035),
    row(FULL, THICK - 0.035),
    row(SOFT, THICK),
    row(CORE, THICK),
  ]);
  for (const side of [-1, 1]) face(on(r, r.m.crumb), row(CORE, side * THICK), side);
}

/** Fills an outline with strips from side to side, facing east (1) or west (-1). */
function face(m: Mesher, points: readonly V3[], side: number): void {
  const n = points.length;
  for (let i = 0; i < Math.floor(n / 2); i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const [c, d] = [points[n - 2 - i]!, points[n - 1 - i]!];
    if (side < 0) {
      m.tri(a, c, b);
      m.tri(a, d, c);
    } else {
      m.tri(a, b, c);
      m.tri(a, c, d);
    }
  }
}

const row = (points: readonly [number, number][], x: number): V3[] =>
  points.map(([z, y]) => [x, y, Z + z]);
// The oven was not quite even: the crust swells a little along the loaf.
const swell = (x: number, i: number): V3[] =>
  FULL.map(([z, y]) => {
    const k = 1 + 0.012 * Math.sin(x * 2.3 + i) + 0.008 * Math.sin(x * 5.1 + z * 2);
    return [x, y * k, Z + z * k];
  });

export function loaf(r: RoomKit): void {
  const crust = on(r, r.m.crust);
  const rows: V3[][] = [row(CORE, WEST), row(SOFT, WEST), swell(WEST + 0.04, 0)];
  for (let x = WEST + 0.4; x < EAST - 0.2; x += 0.4) rows.push(swell(x, 0));
  rows.push(swell(EAST - 0.04, 0), row(SOFT, EAST), row(CORE, EAST));
  crust.grid(rows);
  const crumb = on(r, r.m.crumb);
  face(crumb, row(CORE, EAST), 1);
  // The cut end, and the room inside.
  crumb.grid([row(HOLLOW, WEST + 0.05), row(HOLLOW, WEST), row(CORE, WEST)]);
  crumb.grid([row(HOLLOW, EAST - 0.3), row(HOLLOW, WEST + 0.05)]);
  face(crumb, row(HOLLOW, EAST - 0.3), -1);
  for (const [d, lean] of SLICES) slice(r, EAST + d, lean);

  // Crumbs. Nobody feels responsible.
  for (let i = 0; i < 26; i++) {
    const [a, d] = [i * 2.4, 0.06 + ((i * 7) % 11) * 0.09];
    const k = 0.018 + ((i * 5) % 7) * 0.008;
    crumb.box([WEST - 0.25 - d * 0.8, k * 0.8, Z + Math.sin(a) * 1.5], [k, k * 0.8, k], k * 0.4, a);
  }

  // Inside: a rug, benches along the walls, a table for four who do not want to be found.
  const inside = (material: MaterialId, min: V3, max: V3, bevel: number): void => {
    const [a, b] = [turn(min), turn(max)];
    r.slab(material, [b[0], a[1], a[2]], [a[0], b[1], b[2]], bevel);
  };
  inside(r.m.fabricGreen, [0.4, 0, -1.1], [EAST - 0.4, 0.008, 1.1], 0.003);
  for (const z of [-1.14, 0.68]) {
    inside(r.m.oak, [0.8, 0.02, z], [EAST - 0.4, 0.4, z + 0.46], 0.015);
    for (let x = 0.82; x < EAST - 1; x += 0.83)
      inside(r.m.fabricOrange, [x, 0.4, z + 0.01], [x + 0.81, 0.49, z + 0.45], 0.035);
  }
  table(r, turn([2.1, 0, 0]), Math.PI / 2, [1.8, 0.74, 0.7], r.m.marble, r.m.brass);
  // A line of light in the ridge, and one that shows the grain from outside.
  r.glow([5, 3.3, 1.7]).box(turn([1.8, 2.56, 0]), [0.02, 0.012, 1.5]);
  shine(r, turn([1.5, 2.5, 0]), { tint: [1, 0.7, 0.4], strength: 1.5, range: 6, outer: 1.5 });
  shine(
    r,
    turn([-3.4, 3.5, -1.4]),
    { tint: [1, 0.82, 0.6], strength: 2.6, duty: Duty.always, range: 9, outer: 0.5 },
    [-0.28, -0.42, 0.86],
  );
}

/** Its name hangs over the entrance. */
export function loafSign(r: RoomKit): void {
  neon(r, "BREAD ROOM", turn([-0.08, 3.02, 0]), "-z", 0.32, [1, 0.5, 0.12], false);
}
