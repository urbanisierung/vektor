/** The five villages: their houses at the water on the lots of the map, and what stands out in each. */
import type { V3 } from "@vektor/shell";
import { battlements, placed } from "../karlsruhe/parts";
import { ERASE, type Kit, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { crag } from "./crag";
import { CORNIGLIA, type Lot, MANAROLA, MONTEROSSO, RIOMAGGIORE, TERRACES, VERNAZZA } from "./data";
import { houses } from "./house";
import { church, moved, opening, tower } from "./parts";

/** A square bell tower with two openings on each side of its bells. */
function belfry(kit: Kit, [x, y, z]: V3, side: number, high: number): void {
  kit.both("castleStone").walls(rect(x, z, side, side), { from: y - 4, to: y + high });
  kit.near("castleStone").box([x, y + high - 6, z], [side + 0.6, 0.6, side + 0.6]);
  for (let k = 0; k < 4; k++)
    placed(kit.near("black"), [x, y, z], (k * Math.PI) / 2, (s) => {
      for (const u of [-0.22, 0.22])
        opening(s, u * side, high - 5, side * 0.26, 3.6, -side / 2 - 0.08);
    });
  battlements(kit.near("castleStone"), rect(x, z, side, side), y + high, 0.8);
  kit.solid([x, y - 4, z], [x, y + high, z], side, side, ERASE | STAND);
}

/** The giant of reinforced concrete who carries a terrace on his shoulders, fourteen metres on his rock. */
function giant(kit: Kit, [x, y, z]: V3): void {
  const s = kit.both("dryStone");
  const limb = (a: V3, b: V3, wide: number): void => {
    s.bar([x + a[0], y + a[1], z + a[2]], [x + b[0], y + b[1], z + b[2]], wide, wide * 0.85, true);
  };
  for (const k of [-1, 1]) {
    limb([k * 2.2, 0, 1.5], [k * 1.7, 3.6, -1.2], 1.7);
    limb([k * 1.7, 3.6, -1.2], [k * 0.9, 6, 0.6], 2);
    limb([k * 2.2, 10, 0.2], [k * 4, 8.6, -0.6], 1.4);
    limb([k * 4, 8.6, -0.6], [k * 2.6, 12.4, 0.4], 1.1);
  }
  limb([0, 5.6, 0.6], [0, 9, 0], 3.4);
  limb([0, 8.6, 0.1], [0, 10.8, -0.4], 4.2);
  kit.both("dryStone").lathe(
    [x, y + 10.6, z - 1.3],
    [
      [0, 0.5],
      [0.5, 1.15],
      [1.5, 1.2],
      [2.3, 0.6],
      [2.5, 0.05],
    ],
    9,
  );
  limb([0, 11.6, -2.2], [0, 9.6, -2.3], 1.1);
  // The shell on his back, once a terrace for dancing.
  kit.both("concrete").walls(circle(x, z + 2, 5, 11), {
    from: y + 12.4,
    to: y + 13.3,
    into: circle(x, z + 2, 6.2, 11),
    bottom: true,
  });
  kit.solid([x, y - 2, z], [x, y + 13.5, z], 9, 9, STAND);
}

const MONTE: V3 = [-11_600, 0, -6200];
const monterosso: Model = {
  id: "monterosso",
  marks: [1],
  at: MONTE,
  far: 2200,
  build(kit) {
    houses(kit, { at: MONTE, lots: MONTEROSSO, floors: [3, 4] });
    // The Aurora tower on the rock that parts the old town from the beach.
    const rock = moved(MONTE, [
      [-11_668, -6112],
      [-11_640, -6122],
      [-11_622, -6096],
      [-11_628, -6068],
      [-11_660, -6070],
    ]);
    crag(kit, { outline: rock, foot: -6, top: 13, stuff: "rockDark", seed: 4, rough: 4 });
    tower(kit, [-11_645 - MONTE[0], 13, -6093 - MONTE[2]], { r: 6, high: 13, stuff: "dryStone" });
    // Saint John the Baptist, white and green in stripes, its front to the sea.
    const [cx, cz] = [-11_603 - MONTE[0], -6290 - MONTE[2]];
    church(kit, [cx, 0, cz], 0.42, {
      wide: 19,
      long: 38,
      eaves: 15,
      rise: 5,
      y: 22,
      striped: true,
      wall: "marble",
    });
    belfry(kit, [cx - 17, 22, cz - 12], 7, 30);
    const [gx, gz] = [-12_362 - MONTE[0], -6100 - MONTE[2]];
    crag(kit, {
      outline: moved([0, 0, 0], circle(gx, gz, 10, 8)),
      foot: -4,
      top: 9,
      stuff: "rockDark",
      seed: 9,
      rough: 2,
    });
    giant(kit, [gx, 9, gz]);
  },
};

const VERN: V3 = [-9400, 0, -4990];
const vernazza: Model = {
  id: "vernazza",
  marks: [2],
  at: VERN,
  far: 2200,
  build(kit) {
    houses(kit, { at: VERN, lots: VERNAZZA, floors: [3, 5] });
    const rel = (x: number, y: number, z: number): V3 => [x - VERN[0], y, z - VERN[2]];
    // Santa Margherita at the water, and its eight-sided tower of forty metres.
    church(kit, rel(-9386, 0, -5050), -2.95, { wide: 15, long: 30, eaves: 13, rise: 4, y: 7 });
    const [x, , z] = rel(-9396, 0, -5036);
    const eight = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8);
    kit.both("castleStone").walls(eight(4.3), { from: -3, to: 31, top: false });
    for (const y of [20, 31])
      kit.both("limestone").walls(eight(4.8), { from: y, to: y + 0.7, bottom: true });
    kit.both("ligCream").walls(eight(3.9), { from: 31.7, to: 37, top: false });
    for (let k = 0; k < 8; k++)
      placed(kit.near("black"), [x, 0, z], (k * Math.PI) / 4, (s) => {
        opening(s, 0, 32.3, 1.6, 3.8, -3.65);
        opening(s, 0, 24, 1, 2.6, -4.05);
      });
    kit.both("limestone").walls(eight(4.4), { from: 37, to: 37.6, bottom: true });
    kit.both("rockDark").lathe(
      [x, 37.6, z],
      [
        [0, 3.9],
        [1.6, 4],
        [3.2, 3],
        [4.2, 1.2],
        [4.6, 0.8],
        [6.2, 0.7],
        [7, 0.05],
      ],
      8,
    );
    kit.solid([x, 0, z], [x, 44, z], 8, 8, ERASE | STAND);
    // The castle of the Dorias on the point, its round tower above everything.
    const point = moved(VERN, [
      [-9474, -4944],
      [-9455, -4962],
      [-9420, -4948],
      [-9405, -4925],
      [-9430, -4905],
      [-9466, -4915],
    ]);
    crag(kit, { outline: point, foot: -6, top: 19, stuff: "rockDark", seed: 11, rough: 4 });
    const wall = moved(VERN, [
      [-9458, -4944],
      [-9428, -4952],
      [-9419, -4934],
      [-9448, -4924],
    ]);
    kit.both("dryStone").walls(wall, { from: 14, to: 27 });
    battlements(kit.near("dryStone"), wall, 27, 1);
    tower(kit, rel(-9449, 19, -4932), { r: 5.2, high: 24, stuff: "dryStone" });
    // The breakwater of boulders that closes the little harbour.
    for (let i = 0; i < 16; i++) {
      const [u, w] = [-9478 + i * 3.6, -5082 + Math.sin(i * 0.5) * 7];
      crag(kit, {
        outline: circle(u - VERN[0], w - VERN[2], 3.6, 6, i),
        foot: -3,
        top: 2.2,
        stuff: "rockSchist",
        seed: i,
        columns: 7,
        beds: 2,
        rough: 1,
        loose: true,
      });
    }
  },
};

const CORN: V3 = [-7320, 0, -3300];
/** Its houses stand on the flat head of a rock a good sixty metres over the sea. */
const RAISED: readonly Lot[] = CORNIGLIA.map(([x, z, l, s, yaw, ground]) => [
  x,
  z,
  l,
  s,
  yaw,
  Math.max(ground, 58 + (-3260 - z) * 0.18),
]);
const corniglia: Model = {
  id: "corniglia",
  marks: [3],
  at: CORN,
  far: 2400,
  build(kit) {
    houses(kit, { at: CORN, lots: RAISED, floors: [3, 4] });
    const head = moved(CORN, [
      [-7428, -3332],
      [-7360, -3345],
      [-7258, -3338],
      [-7236, -3290],
      [-7262, -3228],
      [-7330, -3196],
      [-7402, -3232],
      [-7430, -3285],
    ]);
    crag(kit, {
      outline: head,
      foot: -8,
      top: (_, z) => 58 + Math.max(0, -40 - z) * 0.25,
      peak: 60,
      stuff: "rockSchist",
      cap: "foliageOlive",
      seed: 3,
      columns: 56,
      beds: 7,
      rough: 9,
      lean: 0.06,
      loose: true,
    });
    kit.solid([-85, 25, 30], [90, 25, 30], 110, 60);
    // Buttresses and fallen blocks, so that the head is no round tub.
    const blocks: readonly (readonly [number, number, number, number])[] = [
      [-7415, -3262, 17, 46],
      [-7380, -3222, 20, 30],
      [-7330, -3202, 24, 52],
      [-7288, -3214, 15, 24],
      [-7254, -3240, 22, 40],
      [-7236, -3282, 14, 56],
      [-7426, -3306, 13, 50],
      [-7355, -3190, 11, 14],
      [-7272, -3196, 9, 9],
    ];
    blocks.forEach(([x, z, r, top], i) =>
      crag(kit, {
        outline: circle(x - CORN[0], z - CORN[2], r, 7, i * 1.3),
        foot: -8,
        top,
        peak: top + 7,
        stuff: i % 3 ? "rockSchist" : "rockDark",
        cap: i % 2 ? "foliageOlive" : "rockSchist",
        seed: 60 + i,
        columns: 14,
        beds: 4,
        rough: 6,
        lean: 0.45,
        loose: true,
      }),
    );
    // Saint Peter's, at the top end of the lane.
    church(kit, [-7232 - CORN[0], 0, -3405 - CORN[2]], -1.35, {
      wide: 14,
      long: 26,
      eaves: 11,
      rise: 4,
      y: 94,
    });
    // Vineyards on their walls of dry stone.
    for (const row of TERRACES)
      for (let i = 1; i < row.length; i++) {
        const [a, b] = [row[i - 1]!, row[i]!];
        const p = (q: readonly [number, number, number], y: number, dz = 0): V3 => [
          q[0] - CORN[0],
          q[1] + y,
          q[2] + dz - CORN[2],
        ];
        kit.near("dryStone").facing([p(a, -4, 4), p(b, -4, 4), p(b, 3, 3), p(a, 3, 3)], [0, 0, 1]);
        kit.near("lawn").facing([p(a, 3, 3), p(b, 3, 3), p(b, 2.6, -5), p(a, 2.6, -5)], [0, 1, 0]);
        for (const dz of [-2.5, 0.5])
          kit.near("lineBrown").line([p(a, 3.8, dz), p(b, 3.8, dz)], 0.2);
      }
  },
};

const MANA: V3 = [-5810, 0, -1820];
const STACKED: readonly Lot[] = MANAROLA.map(([x, z, l, s, yaw, ground]) => [
  x,
  z,
  l,
  s,
  yaw,
  Math.max(ground, 7),
]);
const manarola: Model = {
  id: "manarola",
  marks: [4],
  at: MANA,
  far: 2200,
  build(kit) {
    houses(kit, { at: MANA, lots: STACKED, floors: [3, 5] });
    const black = (seed: number, top: number, points: readonly P2[]): void =>
      crag(kit, {
        outline: moved(MANA, points),
        foot: -6,
        top,
        stuff: "rockDark",
        seed,
        columns: 40,
        rough: 4,
        lean: 0.14,
      });
    // The black rock under the houses, on both sides of the little harbour.
    black(5, 11, [
      [-5850, -1834],
      [-5806, -1842],
      [-5772, -1800],
      [-5776, -1750],
      [-5820, -1732],
      [-5860, -1765],
      [-5852, -1800],
    ]);
    black(6, 16, [
      [-5846, -1900],
      [-5812, -1905],
      [-5796, -1876],
      [-5822, -1856],
      [-5848, -1868],
    ]);
    // The ramp where the boats are hauled up, and boats on it.
    const at = (x: number, y: number, z: number): V3 => [x - MANA[0], y, z - MANA[2]];
    kit
      .both("concrete")
      .facing(
        [
          at(-5854, -0.5, -1858),
          at(-5854, -0.5, -1840),
          at(-5822, 7.6, -1838),
          at(-5822, 7.6, -1856),
        ],
        [-0.3, 1, 0],
      );
    for (let i = 0; i < 9; i++) {
      const [x, z] = [-5838 + (i % 3) * 6, -1854 + Math.floor(i / 3) * 5.5];
      const y = -0.5 + ((x + 5854) / 32) * 8.1;
      const colour = (["white", "ligRed", "steelBlue", "shutterGreen"] as const)[i % 4]!;
      kit.near(colour).bar(at(x - 2.4, y + 0.5, z), at(x + 2.4, y + 1.6, z), 1.8, 0.9, true);
    }
  },
};

const RIO: V3 = [-4990, 0, -990];
const riomaggiore: Model = {
  id: "riomaggiore",
  marks: [5],
  at: RIO,
  far: 2200,
  build(kit) {
    houses(kit, { at: RIO, lots: RIOMAGGIORE, floors: [4, 6] });
    const black = (seed: number, top: number, points: readonly P2[]): void =>
      crag(kit, {
        outline: moved(RIO, points),
        foot: -6,
        top,
        stuff: "rockSchist",
        cap: "foliageOlive",
        seed,
        columns: 40,
        rough: 5,
      });
    black(7, 17, [
      [-5070, -1060],
      [-5040, -1075],
      [-5012, -1022],
      [-5030, -1000],
      [-5062, -1012],
    ]);
    black(8, 21, [
      [-5030, -958],
      [-4992, -950],
      [-4968, -900],
      [-4986, -862],
      [-5020, -880],
    ]);
    // The pier before the gorge.
    kit
      .both("concrete")
      .bar([-52, 0.4, 2], [-20, 0.4, -2], 7, 1.6, true)
      .bar([-52, 0.4, 2], [-60, 0.4, 22], 5, 1.6, true);
  },
};

export const VILLAGES: readonly Model[] = [monterosso, vernazza, corniglia, manarola, riomaggiore];
