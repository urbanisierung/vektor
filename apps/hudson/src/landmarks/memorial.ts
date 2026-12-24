/**
 * The 9/11 Memorial: two square pools where the towers stood, water falling into each from all sides and again into a square in the
 * middle, bronze around them, and a plaza of pale stone with rows of swamp white oaks. The land cannot be opened here (it is coarse), so
 * the depth of the falls is drawn, as one sees it from above.
 */
import type { Kit, Model } from "./kit/model";
import { circle, type Outline, type P2, rect, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

const AT: V3 = [-3638.2, 5, 2045.05];
const BEARING = 29;
const COS = Math.cos((BEARING * Math.PI) / 180);
const SIN = Math.sin((BEARING * Math.PI) / 180);
/** From the map's x and z to the model's. */
const local = ([x, z]: P2): P2 => [
  (x - AT[0]) * COS + (z - AT[2]) * SIN,
  (z - AT[2]) * COS - (x - AT[0]) * SIN,
];

/** Half a pool's side and half its middle square's. */
const H = 27.1;
const VOID = 8;
/** The pools' middles, where the map has them. */
const POOLS = [local([-3642.2, 1983.4]), local([-3634.2, 2106.7])];
/** Between West, Fulton, Greenwich and Liberty Street. */
const PLAZA: Outline = (
  [
    [-3699, 1915],
    [-3554, 1996],
    [-3588, 2122],
    [-3606, 2192],
    [-3687, 2132],
    [-3728, 2104],
  ] as const
).map(local);
/** What stands on it: the museum's pavilion and the pavilions by West Street. */
const BUILT: readonly Outline[] = [
  [
    [-3582.7, 2080],
    [-3572.4, 2044.9],
    [-3632.3, 2027.4],
    [-3642.6, 2062.5],
  ],
  rect(-3706, 2019, 20, 40),
  rect(-3713, 2061, 14, 30),
].map((o) => o.map((p) => local(p as P2)));

const inside = ([x, z]: P2, outline: Outline): boolean =>
  outline.reduce((odd, [ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length]!;
    return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !odd : odd;
  }, false);

/** The four sides between a square of half side `a` at height `y` and a smaller one `b` at `to`, in `n` strips towards the middle. */
function ring(
  kit: Kit,
  [x, z]: P2,
  [a, y]: P2,
  [b, to]: P2,
  stuffs: readonly StuffName[],
  n = 1,
): void {
  for (let q = 0; q < 4; q++)
    for (let i = 0; i < n; i++) {
      const [s, t] = [(2 * i) / n - 1, (2 * (i + 1)) / n - 1];
      const shape = kit.both(stuffs[(i + q) % stuffs.length]!);
      shape.place([x, 0, z], (q * Math.PI) / 2);
      shape.facing(
        [
          [a * s, y, -a],
          [a * t, y, -a],
          [b * t, to, -b],
          [b * s, to, -b],
        ],
        [0, 1, 0.1],
      );
      shape.place();
    }
}

function pool(kit: Kit, at: P2): void {
  const [x, z] = at;
  const rim = rect(x, z, H * 2, H * 2);
  kit.both("bronze").walls(rim, { from: -0.2, to: 1.05, top: false });
  kit.both("bronze").flat(rim, 1.05, true, [rect(x, z, H * 2 - 3, H * 2 - 3)]);
  // Dark granite, the water falling over it, its foam, and the floor.
  ring(kit, at, [H - 1.5, 1.05], [H - 2.6, 0.55], ["black"]);
  ring(kit, at, [H - 2.6, 0.55], [H - 7.5, 0.1], ["floodFall", "floodFall", "floodFallDim"], 33);
  ring(kit, at, [H - 7.5, 0.1], [H - 8.2, 0.08], ["floodFall"]);
  ring(kit, at, [H - 8.2, 0.08], [VOID + 0.8, 0.08], ["water"]);
  // The square in the middle, whose floor nobody sees.
  ring(kit, at, [VOID + 0.8, 0.08], [VOID, 0.12], ["floodFall"]);
  ring(kit, at, [VOID, 0.12], [VOID - 2, 0.06], ["floodFall", "floodFallDim"], 14);
  kit.both("black").flat(rect(x, z, VOID * 2 - 4, VOID * 2 - 4), 0.06);
  for (let q = 0; q < 4; q++)
    for (let i = -2; i <= 2; i++) {
      const lamp: V3 = [i * 10, 1.2, -H + 0.7];
      kit.near("lineLampWarm").place([x, 0, z], (q * Math.PI) / 2);
      kit.near("lineLampWarm").lamp(lamp, 0.08).place();
    }
}

/** Free for a tree: on the plaza, and not by a pool or a pavilion. */
function clear([x, z]: P2): boolean {
  const near: P2[] = rect(x, z, 8, 8);
  return (
    near.every((p) => inside(p, PLAZA)) &&
    POOLS.every(([px, pz]) => Math.max(Math.abs(x - px), Math.abs(z - pz)) > H + 5) &&
    !BUILT.some((o) => near.some((p) => inside(p, o)))
  );
}

/** Rows of oaks, on their strips of green. */
function grove(kit: Kit): void {
  let n = 0;
  for (let j = -14; j <= 14; j++)
    for (let i = -14; i <= 14; i++) {
      const p: P2 = [i * 8.5 + 3, j * 9.5];
      if (!clear(p)) continue;
      const [x, z] = p;
      kit.both("lawn").flat(rect(x, z, 8.5, 3.4), 0.05);
      const k = (n++ * 37) % 11;
      const size = 0.85 + k * 0.025;
      const tree: V3 = [x + ((k % 3) - 1) * 0.5, 0, z];
      kit.near("planks").bar(tree, [tree[0], 4 * size, z], 0.45);
      const leaves = k % 2 ? "foliageOlive" : "foliageBrown";
      kit.near(leaves).lathe(
        tree,
        [
          [2.8 * size, 0],
          [4.2 * size, 2.9 * size],
          [6.4 * size, 3.1 * size],
          [9 * size, 0],
        ],
        7,
      );
      // Far away a pointed crown of four faces.
      const base = circle(tree[0], z, 3.4 * size, 4);
      base.forEach((a, c) => {
        const b = base[(c + 1) % 4]!;
        kit.far(leaves).facing(
          [
            [a[0], 3 * size, a[1]],
            [b[0], 3 * size, b[1]],
            [tree[0], 8.6 * size, z],
          ],
          [a[0] + b[0] - 2 * tree[0], 2, a[1] + b[1] - 2 * z],
        );
      });
    }
}

export const memorial: Model = {
  id: "memorial",
  at: AT,
  bearing: BEARING,
  far: 1200,
  build(kit) {
    kit.both("roofPale").walls(PLAZA, { from: -5, to: 0, top: false });
    kit.both("roofPale").flat(
      PLAZA,
      0,
      true,
      POOLS.map(([x, z]) => rect(x, z, H * 2, H * 2)),
    );
    for (const at of POOLS) pool(kit, at);
    grove(kit);
  },
};
