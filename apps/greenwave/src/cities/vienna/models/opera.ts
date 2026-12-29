/**
 * What stands on and before the State Opera, 1869: the loggia of five arches with its bronze Muses, the two winged horses above,
 * the arcades along the flanks, the gilded ridge 41 m up and two fountains. The house itself is the map's.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group, opening } from "@vektor/hudson/landmarks/parts";
import { horse } from "./horse";

/** The axis of the front, half the loggia's width, the map's front wall and the loggia's face. */
const [X, HALF, WALL, FACE] = [-4.75, 15.75, -50.4, -52.6];
/** Where the arches stand, from the axis. */
const BAYS = [-12, -6, 0, 6, 12];
/** The floor of the loggia and the top of its cornice. */
const [FLOOR, TOP] = [8.2, 18.4];

/** A wall along u with round arches in it, `thick` metres deep. */
function arcade(
  kit: Kit,
  at: V3,
  u: V3,
  half: number,
  [foot, high]: P2,
  holes: readonly (readonly [x: number, w: number, top: number])[],
  thick: number,
): void {
  kit.near("floodStone").plate(
    [
      [-half, foot],
      [half, foot],
      [half, high],
      [-half, high],
    ],
    holes.map(([x, w, top]) => opening(x, foot + 0.05, w, top, 8)),
    at,
    u,
    [0, 1, 0],
    thick,
  );
}

/** A basin with two bowls, water and a figure on top. */
function fountain(kit: Kit, x: number, z: number): void {
  const stone = kit.near("floodStoneMid");
  stone.lathe(
    [x, 0, z],
    [
      [0, 3.3],
      [0.8, 3.4],
      [0.9, 3.1],
      [0.7, 2.9],
    ],
    16,
  );
  kit.near("floodFallDim").flat(
    Array.from({ length: 16 }, (_, i): P2 => {
      const a = (i / 16) * Math.PI * 2;
      return [x + Math.cos(a) * 3, z + Math.sin(a) * 3];
    }),
    0.7,
  );
  kit.near("floodCream").lathe(
    [x, 0, z],
    [
      [0, 0.8],
      [2.4, 0.45],
      [2.8, 1.7],
      [3, 1.7],
      [3.1, 0.3],
      [4.8, 0.25],
      [5.1, 0.95],
      [5.3, 0.95],
      [5.35, 0.2],
    ],
    12,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit
      .near("floodFall")
      .bar(
        [x + Math.cos(a) * 1.65, 2.9, z + Math.sin(a) * 1.65],
        [x + Math.cos(a) * 2.2, 0.75, z + Math.sin(a) * 2.2],
        0.12,
      );
  }
  group(kit, [x, 5.3, z], [1, 2.2, 0.6], 1, "floodStone");
  kit.far("floodStone").box([x, 2.5, z], [3, 5, 3], false);
}

export const opera: Model = {
  id: "opera",
  at: [1262, 18.9, -20],
  bearing: 198.6,
  far: 800,
  build(kit) {
    const pale = kit.near("floodCream");
    const gold = kit.near("floodGold");
    const depth = WALL - FACE;
    const middle = (WALL + FACE) / 2;

    // The ground floor: five doorways under round arches.
    arcade(
      kit,
      [X, 0, FACE + 0.4],
      [1, 0, 0],
      HALF,
      [0, FLOOR - 0.5],
      BAYS.map((x) => [x, 3.9, 6.4] as const),
      0.8,
    );
    pale.box([X, FLOOR - 0.25, middle - 0.15], [HALF * 2 + 0.6, 0.5, depth + 0.3]);
    // The loggia over it, open, with the lit hall behind.
    arcade(
      kit,
      [X, 0, FACE + 0.4],
      [1, 0, 0],
      HALF,
      [FLOOR, TOP - 1.2],
      BAYS.map((x) => [x, 4.2, 15.8] as const),
      0.8,
    );
    for (const x of BAYS) {
      kit
        .near("roomWarm")
        .plate(opening(X + x, FLOOR, 3.6, 15), [], [0, 0, WALL - 0.35], [1, 0, 0], [0, 1, 0], 0.05);
      kit.near("lampWarm").box([X + x, 5.6, -51], [0.45, 0.6, 0.25]);
      // The Muse in her arch, on a plinth.
      pale.box([X + x, FLOOR + 0.55, FACE + 0.25], [1.7, 1.1, 1.3]);
      group(kit, [X + x, FLOOR + 1.1, FACE + 0.2], [1.3, 3.7, 0.6], 1, "floodCopperDim");
    }
    balustrade(kit, [X - HALF, FLOOR, FACE - 0.1], [X + HALF, FLOOR, FACE - 0.1], "floodStoneMid");
    // Columns between the arches, below and above, and the keystones.
    const piers = [-15, -9, -3, 3, 9, 15];
    columns(
      kit,
      piers.map((x): V3 => [X + x, 0, FACE - 0.25]),
      7.4,
      0.34,
      "floodCream",
      10,
    );
    columns(
      kit,
      piers.map((x): V3 => [X + x, FLOOR, FACE - 0.25]),
      8.9,
      0.38,
      "floodCream",
      10,
    );
    for (const x of BAYS) {
      pale.box([X + x, 6.7, FACE - 0.05], [0.7, 0.9, 0.35]);
      pale.box([X + x, 16.1, FACE - 0.05], [0.7, 0.9, 0.35]);
    }
    for (const side of [-1, 1])
      kit.near("floodStoneMid").box([X + side * HALF, 8.6, middle], [0.7, 17.2, depth]);
    // Cornice, gilded line, balustrade and the people on it.
    pale.walls(rect(X, middle - 0.15, HALF * 2 + 1.2, depth + 0.5), {
      from: TOP - 1.2,
      to: TOP - 0.3,
      bottom: true,
    });
    gold.box([X, TOP - 1.35, FACE - 0.05], [HALF * 2, 0.14, 0.1]);
    kit
      .near("floodStoneMid")
      .walls(rect(X, middle, HALF * 2 + 0.4, depth), { from: TOP - 0.3, to: TOP });
    balustrade(kit, [X - HALF, TOP, FACE], [X + HALF, TOP, FACE], "floodStone");
    for (const x of piers.slice(1, -1))
      group(kit, [X + x, TOP + 1.1, FACE], [0.9, 2.4, 0.5], 1, "floodStone");

    // The winged horses at the corners, on high pedestals.
    for (const side of [-1, 1]) {
      const x = X + side * (HALF - 1);
      kit.both("floodStoneMid").box([x, 19.4, -51.2], [2.8, 3.2, 3.6]);
      pale.box([x, 21.15, -51.2], [3.2, 0.4, 4]);
      horse(kit.near("floodCopperMid"), [x, 21.3, -51.2], -side * 0.35, 1.15, {
        rear: true,
        wings: true,
      });
      group(kit, [x + side * 0.9, 21.3, -51.8], [0.8, 2.6, 0.5], 1, "floodCopperDim");
      kit.far("floodCopper").box([x, 23.6, -51.2], [2, 4.4, 3], false);
    }

    // Arcades along both flanks, a terrace with a balustrade on each.
    for (const [side, edge] of [
      [1, 24.5],
      [-1, -33.6],
    ] as const) {
      const face = edge + side * 1.9;
      const holes = Array.from({ length: 9 }, (_, i) => [(i - 4) * 4.9, 3.7, 5.9] as const);
      arcade(kit, [face, 0, -19.7], [0, 0, 1], 22.4, [0, 7.2], holes, 0.6);
      const mid = (edge + face) / 2;
      pale.walls(rect(mid, -19.7, 2.6, 45.4), { from: 7.1, to: 7.7, bottom: true });
      balustrade(kit, [face, 7.7, -42.2], [face, 7.7, 2.8], "floodStone");
      for (let i = 0; i < 9; i++) {
        const z = -19.7 + (i - 4) * 4.9;
        kit.near("lampWarm").box([edge + side * 0.7, 5.4, z], [0.3, 0.45, 0.3]);
        pale.box([face + side * 0.35, 6.4, z], [0.2, 0.7, 0.55]);
      }
      // The top of the wing: statues along its edge.
      balustrade(
        kit,
        [edge + side * 0.2, 18, -42.4],
        [edge + side * 0.2, 18, 2.5],
        "floodStoneMid",
      );
      for (let i = 0; i < 7; i++)
        group(kit, [edge + side * 0.2, 19.1, -40 + i * 6.8], [0.8, 2.1, 0.5], 1, "floodStone");
      pale.walls(rect(edge + side * 0.25, -20, 0.6, 45), { from: 17.3, to: 18, bottom: true });
    }

    for (const x of [26.4, -35.5])
      kit.far("floodStone").box([x, 3.8, -19.7], [0.6, 7.6, 45], false);

    // The ridge of the great roof: a gilded crest, and gilded ribs at its ends.
    const ridge = 41.1;
    gold.bar([-4.7, ridge, -28], [-4.7, ridge, 62], 0.3, 0.3, true);
    for (let z = -28; z <= 62; z += 2.5) {
      const big = (z + 28) % 10 === 0;
      gold.lathe(
        [-4.7, ridge, z],
        [
          [0, 0.16],
          [big ? 0.9 : 0.5, big ? 0.42 : 0.26],
          [big ? 1.9 : 1, 0],
        ],
        5,
      );
    }
    for (const z of [-28, 62]) group(kit, [-4.7, ridge, z], [1.2, 3, 0.6], 1, "floodGold");
    kit.far("floodGold").box([-4.7, ridge + 0.4, 17], [0.5, 0.8, 90], false);

    for (const x of [X - 25, X + 25]) fountain(kit, x, -50);

    kit.far("floodStone").box([X, 9.2, middle], [HALF * 2, 18.4, depth], false);
  },
};
