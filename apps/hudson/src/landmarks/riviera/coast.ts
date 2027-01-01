/** Between Antibes and Monaco: trophy, village on its rock, lighthouses, the rose villa, the pink dome, the Russian church, the white waves of the marina. */
import type { V3 } from "@vektor/shell";
import { gabled, windows } from "../allgaeu/parts";
import { crag } from "../cinqueterre/crag";
import { rampart, tower as keep } from "../cinqueterre/parts";
import { balustrade, belltower, cypress, here, palazzo, storeys, tree } from "../como/parts";
import { bowl, house, inset } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { waterfall } from "../kit/cliff";
import { circle, rect, type P2 } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { column, dome } from "../venice/parts";
import { palm } from "./monaco";
import { yacht } from "./yachts";

const TROPHY: V3 = [8192, 486, -7195];
const trophy: Model = {
  id: "trophy-of-the-alps",
  marks: [4],
  at: TROPHY,
  far: 3600,
  build(kit) {
    const s = "limestone";
    const base = here(TROPHY, [
      [8174, -7187],
      [8202, -7178],
      [8211, -7205],
      [8183, -7214],
    ]);
    kit.both("dryStone").walls(inset(base, -4), { from: -6, to: 2.4 });
    kit.both(s).walls(base, { from: 2.4, to: 13 });
    kit.near(s).walls(inset(base, -0.8), { from: 12.2, to: 13.6, bottom: true });
    // Of the ring of columns a quarter stands again, before the core of rubble.
    kit.both("castleStone").walls(circle(0, 0, 7.4, 20), { from: 13, to: 25 });
    kit.both(s).walls(circle(0, 0, 11.4, 24), { from: 13.4, to: 15 });
    for (let i = 0; i < 8; i++) {
      const a = 1.9 + i * 0.27;
      const [x, z] = [Math.cos(a) * 10, Math.sin(a) * 10];
      column(kit.near(s), [x, 15, z], 9.6, 0.62, 9);
      column(kit.far(s), [x, 15, z], 9.6, 0.7, 4);
      if (i === 7) continue;
      const b = a + 0.27;
      kit.both(s).bar([x, 25.6, z], [Math.cos(b) * 10, 25.6, Math.sin(b) * 10], 2.4, 2.4, true);
    }
    for (const [a, h] of [
      [0.2, 4],
      [0.8, 6.4],
      [5.1, 2.6],
    ] as const)
      column(kit.near(s), [Math.cos(a) * 10, 15, Math.sin(a) * 10], h, 0.62, 9);
    // What is left of the stepped roof that carried Augustus: a broken tooth.
    for (const [x, z, w, d, h] of [
      [0.6, 1.2, 9, 8, 29],
      [-0.6, 2.4, 6.6, 5, 32],
      [-1.4, 3, 3.6, 3.4, 35],
      [3.4, -2, 4, 3.6, 27.4],
    ] as const)
      kit.both("castleStone").walls(rect(x, z, w, d), { from: 24, to: h });
    for (const [x, z] of [
      [-30, 18],
      [-34, 6],
      [32, 26],
      [36, -14],
      [-24, -30],
    ] as const)
      cypress(kit, [x, -1, z], 13);
    kit.solid([0, 0, 0], [0, 13, 0], 28, 28);
    kit.solid([0, 13, 0], [0, 34, 0], 16, 16);
  },
};

const EZE: V3 = [4950, 380, -5360];
const eze: Model = {
  id: "eze",
  at: EZE,
  far: 3000,
  build(kit) {
    // The rock that carries the ruin and the garden of cactus, more than four hundred metres over the sea.
    crag(kit, {
      outline: [
        [-34, -30],
        [-6, -40],
        [26, -28],
        [36, 2],
        [24, 34],
        [-6, 44],
        [-34, 26],
        [-42, -4],
      ],
      foot: -34,
      top: 20,
      peak: 34,
      stuff: "rockPale",
      cap: "castleStone",
      seed: 161,
      columns: 30,
      beds: 5,
      rough: 5,
      lean: 0.55,
    });
    rampart(
      kit,
      [
        [-14, -12],
        [6, -15],
        [14, 0],
        [6, 13],
        [-12, 11],
      ],
      16,
      38,
    );
    kit.both("castleStone").walls(rect(-6, -3, 8, 7), { from: 30, to: 46 });
    kit.both("castleStone").walls(rect(7, 5, 6, 3), { from: 30, to: 43 });
    // Houses of the same grey stone all round, packed like a wall, each lower than the last.
    let i = 0;
    for (const [r, high, n] of [
      [48, 6, 12],
      [66, -4, 16],
      [84, -14, 18],
    ] as const)
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + r;
        const [x, z] = [Math.cos(a) * r * 0.86, Math.sin(a) * r];
        i++;
        const [w, d, h] = [9 + ((i * 5) % 6), 7 + ((i * 3) % 4), high + ((i * 7) % 6)];
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const p = (u: number, v: number): P2 => [x + c * v - s * u, z + s * v + c * u];
        const body: [P2, P2, P2, P2] = [
          p(-w / 2, -d / 2),
          p(-w / 2, d / 2),
          p(w / 2, d / 2),
          p(w / 2, -d / 2),
        ];
        gabled(kit, body, {
          from: high - 34,
          eaves: h,
          rise: 2.2,
          wall: i % 4 === 0 ? "ligCream" : i % 7 === 0 ? "ligOchre" : "castleStone",
          roof: "clayRoof",
        });
        const near = Object.assign(Object.create(kit) as Kit, { far: () => kit.near("black") });
        if (k % 2 === 0)
          windows(near, body, [
            { y: h - 3.4, w: 0.9, h: 1.4, bay: 3.4, flat: true, frame: "shutterGreen" },
          ]);
      }
    // The church with its yellow front and square tower.
    const [cx, cz] = [4971 - EZE[0], -5384 - EZE[2]];
    const nave: [P2, P2, P2, P2] = [
      [cx - 7, cz + 13],
      [cx + 7, cz + 13],
      [cx + 7, cz - 15],
      [cx - 7, cz - 15],
    ];
    gabled(kit, nave, { from: -30, eaves: 13, rise: 4, wall: "ligYellow", roof: "clayRoof" });
    belltower(kit, cx + 10, cz - 6, {
      side: 6,
      foot: -30,
      shaft: 22,
      belfry: 6,
      wall: "ligYellow",
      trim: "white",
      cap: 3,
      kind: "dome",
      cover: "clayRoof",
      clock: true,
    });
    for (const [x, z, y] of [
      [-22, -20, 24],
      [-26, 2, 24],
      [-18, 20, 24],
      [18, -20, 24],
      [20, 16, 24],
      [2, 28, 24],
    ] as const)
      cypress(kit, [x, y, z], 8);
  },
};

/** White steps, gallery, lantern. */
function lighthouse(
  kit: Kit,
  l: { sides: number; r: number; high: number; wall: StuffName; lantern: StuffName; turn?: number },
): void {
  const { sides: n, r, high, wall, turn = 0 } = l;
  const foot = circle(0, 0, r, n, turn);
  const top = circle(0, 0, r * 0.82, n, turn);
  kit.both(wall).walls(foot, { from: -4, to: high, into: top, top: false });
  for (const [k, y, h] of [
    [1.28, high, 0.8],
    [1.1, high - 1, 1],
  ] as const)
    kit
      .near("white")
      .walls(circle(0, 0, r * 0.82 * k, n, turn), { from: y, to: y + h, bottom: true });
  const [room, up] = [r * 0.5, high + 0.8];
  kit.both("glass").walls(circle(0, 0, room, 12), { from: up, to: up + 3.4, top: false });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.near(l.lantern).box([Math.cos(a) * room, up + 1.7, Math.sin(a) * room], [0.16, 3.4, 0.16]);
  }
  for (const level of ["near", "far"] as const)
    kit[level](l.lantern).lathe(
      [0, up + 3.4, 0],
      [[0, room * 1.12], ...bowl(room, room * 0.8, 4, 0.2), [room * 0.8 + 2.4, 0.05]],
      level === "near" ? 14 : 7,
    );
  for (let y = 5; y < high - 4; y += 6)
    kit.near("black").box([0, y, -r * (1 - (0.18 * y) / high)], [0.8, 1.6, 0.5]);
  kit.solid([0, -2, 0], [0, high + 7, 0], r * 2, r * 2);
}

const FERRAT: V3 = [2163, 19, 534];
const ferrat: Model = {
  id: "cap-ferrat-light",
  marks: [5],
  at: FERRAT,
  far: 2600,
  build(kit) {
    lighthouse(kit, { sides: 8, r: 4.4, high: 28, wall: "limestone", lantern: "steelGreen" });
    palazzo(kit, rect(-14, -5, 14, 9), { from: -5, floor: 0.5, eaves: 5, wall: "white" });
    kit.both("limestone").walls(rect(-6, -2, 34, 22), { from: -8, to: -0.4 });
    for (const [x, z, r] of [
      [-26, -14, 6],
      [-20, -22, 7],
      [-6, -26, 7],
      [10, -20, 6],
      [18, -8, 5],
      [-30, 2, 5],
    ] as const)
      tree(kit, [x, 1, z], r, 0.6);
  },
};
const GAROUPE: V3 = [-13_467.5, 75, 12_844.5];
const garoupe: Model = {
  id: "garoupe-light",
  marks: [11],
  at: GAROUPE,
  far: 2600,
  build(kit) {
    lighthouse(kit, {
      sides: 4,
      r: 4.6,
      high: 25,
      wall: "limestone",
      lantern: "steelDark",
      turn: Math.PI / 4,
    });
    palazzo(kit, rect(0, 11, 26, 9), { from: -4, floor: 0.5, eaves: 5, wall: "white" });
    // The chapel of the sailors beside it.
    gabled(
      kit,
      [
        [-30, -10],
        [-30, 2],
        [-12, 2],
        [-12, -10],
      ],
      { from: -4, eaves: 6, rise: 3, wall: "ligCream", roof: "clayRoof" },
    );
    for (const [x, z, r] of [
      [-22, 18, 6],
      [20, -10, 7],
      [24, 16, 6],
      [4, -22, 7],
    ] as const)
      tree(kit, [x, 0, z], r, 0.6);
  },
};

const EPHRUSSI: V3 = [2290, 51, -1843];
const ephrussi: Model = {
  id: "villa-ephrussi",
  marks: [6],
  at: EPHRUSSI,
  far: 1800,
  build(kit) {
    const body = here(EPHRUSSI, [
      [2262, -1856],
      [2311, -1853],
      [2314, -1833],
      [2276, -1829],
      [2264, -1846],
    ]);
    house(kit, body, {
      from: -8,
      eaves: 12.5,
      wall: "ligRose",
      roof: "clayRoof",
      slopes: [[5, 2.4]],
      trim: "white",
    });
    windows(
      kit,
      body,
      storeys(1.2, 2, 5.4).map((r) => ({ ...r, w: 1.5, h: 3.2, bay: 4, flat: false })),
      {
        least: 8,
      },
    );
    balustrade(
      kit,
      [...inset(body, -0.4), inset(body, -0.4)[0]!].map(([x, z]): V3 => [x, 12.5, z]),
      "white",
    );
    // The long basin of the French garden, like the deck of a ship between two bays, and the temple at its end.
    const south = 60;
    kit.both("limestone").walls(rect(6, 40, 34, 64), { from: -14, to: -1.5 });
    kit.near("lawn").flat(rect(6, 40, 32, 62), -1.42);
    kit.near("white").walls(rect(6, 40, 9, 50), { from: -1.5, to: -1 });
    kit.near("water").flat(rect(6, 40, 8.2, 49), -0.94);
    for (let i = 0; i < 5; i++) {
      const z = 20 + i * 10;
      kit.near("white").lathe(
        [6, -1, z],
        [
          [0, 0.2],
          [4.4 - Math.abs(i - 2) * 0.6, 0.06],
        ],
        5,
      );
      for (const x of [-7, 19]) cypress(kit, [x, -1.5, z], 7);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      column(
        kit.near("white"),
        [6 + Math.cos(a) * 3, -1.4, south + 8 + Math.sin(a) * 3],
        5,
        0.3,
        7,
      );
    }
    kit
      .both("white")
      .lathe([6, 3.6, south + 8], [[0, 3.8], [0.7, 3.8], ...bowl(3.4, 2.4, 5, 0.7)], 14);
    kit.solid([-22, -4, -5], [20, -4, -2], 20, 19);
  },
};

const NEGRESCO: V3 = [-3380, 13, -1634];
const negresco: Model = {
  id: "pink-dome",
  marks: [7],
  at: NEGRESCO,
  far: 2200,
  build(kit) {
    const body = here(NEGRESCO, [
      [-3347, -1671],
      [-3353, -1675],
      [-3408, -1661],
      [-3413, -1656],
      [-3413, -1599],
      [-3405, -1592],
      [-3355, -1607],
      [-3347, -1614],
    ]);
    house(kit, body, {
      from: -5,
      eaves: 19,
      wall: "white",
      roof: "slate",
      slopes: [
        [2, 5.6],
        [6, 7],
      ],
      dormers: 5,
      trim: "white",
    });
    windows(
      kit,
      body,
      [
        { y: 0.8, w: 2, h: 3.4, bay: 4.2, pane: "warmWindow" },
        ...[5.4, 8.8, 12.2, 15.4].map((y) => ({
          y,
          w: 1.3,
          h: 2.2,
          bay: 4.2,
          flat: true,
          pane: "glass" as const,
        })),
      ],
      { least: 7 },
    );
    // Round corners with domes; the pink one stands to the east over the sea.
    for (const [x, z, r, roof] of [
      [28, 23, 6.6, "ligRose"],
      [-27, 37, 5.2, "slate"],
    ] as const) {
      kit.both("white").walls(circle(x, z, r, 20), { from: -5, to: 20, top: false });
      for (const y of [1, 5.4, 8.8, 12.2, 15.4])
        kit.near("glass").walls(circle(x, z, r + 0.06, 20), { from: y, to: y + 2, top: false });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        kit.near("white").box([x + Math.cos(a) * r, 9.6, z + Math.sin(a) * r], [1.1, 20, 1.1]);
      }
      dome(kit, [x, 20, z], {
        r: r - 0.5,
        drum: 3.4,
        rise: r * 1.18,
        lantern: 5,
        wall: "white",
        roof,
        windows: 9,
        swell: 0.12,
        ribs: 12,
      });
    }
    // Palms along the Promenade.
    for (let i = -7; i <= 7; i++) palm(kit, [i * 13, -2, 62 - i * 2.4], 11 + (i & 1));
    kit.solid([-18, -4, 0], [18, -4, 0], 62, 30);
  },
};

const NICHOLAS: V3 = [-3711, 23, -2646];
const nicholas: Model = {
  id: "russian-cathedral",
  marks: [8],
  at: NICHOLAS,
  far: 2000,
  build(kit) {
    const brick = "brickRed";
    // A Greek cross of brick with pale stone and tiles, five domes over it and the sixth on the belfry to the west.
    const turn = 0.52;
    const t = ([x, z]: P2): P2 => [
      x * Math.cos(turn) + z * Math.sin(turn),
      -x * Math.sin(turn) + z * Math.cos(turn),
    ];
    const block = (x: number, z: number, w: number, d: number): P2[] => rect(x, z, w, d).map(t);
    for (const [o, eaves] of [
      [block(0, 0, 18, 18), 17],
      [block(0, 0, 28, 9), 15],
      [block(0, 0, 9, 28), 15],
    ] as const) {
      kit.both(brick).walls(o, { from: -4, to: eaves });
      kit.near("marble").walls(inset(o, -0.5), { from: eaves - 1.2, to: eaves, bottom: true });
      kit.near("marble").walls(inset(o, -0.3), { from: 0, to: 1.8 });
      windows(kit, o, [{ y: 4, w: 1.4, h: 6, bay: 5, pane: "leadedAmber" }], { least: 6 });
    }
    const onion = (
      x: number,
      z: number,
      r: number,
      foot: number,
      neck: number,
      roof: StuffName,
    ): void => {
      const [px, pz] = t([x, z]);
      const drum = circle(px, pz, r * 0.74, 12);
      kit.both(brick).walls(drum, { from: foot, to: neck, top: false });
      windows(
        kit,
        drum,
        [{ y: neck - r * 1.5, w: 0.6, h: r * 1.1, bay: r * 0.38, pane: "black" }],
        {
          least: 0.5,
        },
      );
      kit
        .near("marble")
        .walls(circle(px, pz, r * 0.86, 12), { from: neck - 0.5, to: neck, bottom: true });
      for (const [level, n] of [
        ["near", 18],
        ["far", 8],
      ] as const)
        kit[level](roof).lathe(
          [px, neck, pz],
          [
            [0, r * 0.74],
            [r * 0.45, r * 0.98],
            [r * 0.8, r],
            [r * 1.25, r * 0.8],
            [r * 1.65, r * 0.4],
            [r * 2.05, r * 0.13],
            [r * 2.4, 0.06],
          ],
          n,
        );
      kit.near("gold").box([px, neck + r * 2.4 + 1.1, pz], [0.18, 2.6, 0.18]);
      kit.near("gold").box([px, neck + r * 2.4 + 1.5, pz], [0.16, 0.18, 1.2]);
      kit.near("gold").box([px, neck + r * 2.4 + 0.7, pz], [0.16, 0.16, 0.8]);
    };
    const [cx, cz] = t([0, 0]);
    kit.both(brick).walls(circle(cx, cz, 6, 8, 0.4 - turn), {
      from: 16,
      to: 24,
      into: circle(cx, cz, 3.8, 8, 0.4 - turn),
    });
    onion(0, 0, 4.9, 22, 31, "gold");
    for (const [x, z] of [
      [-6.4, -6.4],
      [6.4, -6.4],
      [6.4, 6.4],
      [-6.4, 6.4],
    ] as const)
      onion(x, z, 2.7, 16, 25, "jade");
    // The belfry with its tent of tiles.
    const bell = block(-17, 0, 7, 7);
    kit.both(brick).walls(bell, { from: -4, to: 17, top: false });
    windows(kit, bell, [{ y: 11, w: 1.4, h: 4, bay: 3, pane: "black" }], { least: 4 });
    kit.both("jade").walls(inset(bell, -0.4), { from: 17, to: 25, into: inset(bell, 2.5) });
    onion(-17, 0, 1.5, 24, 27, "gold");
    for (const [x, z, r] of [
      [24, 14, 5],
      [22, -18, 5],
      [-14, 24, 5],
      [-30, -16, 5],
      [2, -26, 4],
    ] as const)
      palm(kit, [x, -0.5, z], 7 + r);
    kit.solid([cx, -4, cz], [cx, 26, cz], 24, 24);
    kit.solid([cx, 26, cz], [cx, 42, cz], 9, 9);
  },
};

const LIGHT: V3 = [-950, 2, -1176];
const o = (x: number, z: number): V3 => [x - LIGHT[0], 0, z - LIGHT[2]];
const nice: Model = {
  id: "castle-hill",
  marks: [12],
  at: LIGHT,
  far: 2600,
  build(kit) {
    // Port light at the end of its long mole.
    lighthouse(kit, { sides: 14, r: 2.8, high: 17, wall: "white", lantern: "steelRed" });
    // On the hill: the Tour Bellanda at its foot by the sea, and the fall that was built for the view.
    const [bx, , bz] = o(-1695, -1512);
    keep(kit, [bx, 12, bz], { r: 9, high: 24, stuff: "castleStone" });
    const [fx, , fz] = o(-1600, -1745);
    crag(kit, {
      outline: [
        [fx - 16, fz - 8],
        [fx + 14, fz - 10],
        [fx + 18, fz + 8],
        [fx - 14, fz + 10],
      ],
      foot: 48,
      top: 82,
      stuff: "rockPale",
      cap: "lawn",
      seed: 171,
      columns: 18,
      beds: 3,
      rough: 3,
    });
    waterfall(kit, [fx, 82, fz + 9], { dx: 0, dz: 1, high: 24, wide: 13, out: 6 });
  },
};

const CARRE: V3 = [-13_905, 18, 9957];
const carre: Model = {
  id: "fort-carre",
  marks: [10],
  at: CARRE,
  far: 2400,
  build(kit) {
    // A star with four points of the 16th century, the old round tower in its middle.
    const star: P2[] = [
      [-52, -17],
      [-18, -20],
      [-7, -30],
      [16, -54],
      [18, -20],
      [24, -4],
      [50, 19],
      [18, 21],
      [4, 28],
      [-19, 54],
      [-22, 16],
      [-28, 4],
    ];
    rampart(kit, star, -8, 13, "castleStone");
    keep(kit, [0, 0, 0], { r: 13, high: 23, sides: 24, stuff: "castleStone" });
    kit.near("castleStone").walls(circle(0, 0, 6, 16), { from: 22, to: 23.6 });
    kit.near("lineGrey").line(
      [
        [0, 23, 0],
        [0, 33, 0],
      ],
      0.1,
    );
    for (const [stuff, x] of [
      ["steelBlue", 0.8],
      ["white", 2],
      ["red", 3.2],
    ] as const)
      kit.near(stuff).box([x, 31.6, 0], [1.2, 2.4, 0.1]);
    kit.solid([-30, -4, 0], [30, -4, 0], 40, 18);
    kit.solid([0, 10, 0], [0, 24, 0], 26, 26);
  },
};

/** The two long sides of an outline that runs from tip to tip and back, cut into `n` pieces of the same length. */
function sides(outline: readonly P2[], turn: number, n: number): [P2, P2][] {
  const cut = (line: readonly P2[]): P2[] => {
    const at = [0];
    for (let i = 1; i < line.length; i++)
      at.push(
        at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]),
      );
    return Array.from({ length: n + 1 }, (_, k): P2 => {
      const s = (k / n) * at.at(-1)!;
      let i = 1;
      while (i < at.length - 1 && at[i]! < s) i++;
      const t = (s - at[i - 1]!) / (at[i]! - at[i - 1]! || 1);
      const [a, b] = [line[i - 1]!, line[i]!];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  };
  const there = cut(outline.slice(0, turn + 1));
  const back = cut([outline[0]!, ...outline.slice(turn + 1).toReversed()]);
  return there.map((p, i) => [p, back[i]!]);
}

const MARINA: V3 = [-13_150, 12, 5030];
/** The four houses: outline from tip to tip and back, the index of the far tip, storeys, where along it the crest is. */
const WAVES: readonly { outline: readonly P2[]; turn: number; floors: number; crest: number }[] = [
  {
    outline: [
      [-13079, 5172],
      [-13085, 5163],
      [-13102, 5173],
      [-13121, 5193],
      [-13136, 5224],
      [-13139, 5252],
      [-13144, 5275],
      [-13158, 5291],
      [-13178, 5296],
      [-13202, 5290],
      [-13220, 5277],
      [-13244, 5278],
      [-13242, 5291],
      [-13225, 5292],
      [-13207, 5304],
      [-13178, 5309],
      [-13152, 5303],
      [-13132, 5281],
      [-13126, 5256],
      [-13123, 5229],
      [-13111, 5201],
      [-13094, 5183],
    ],
    turn: 11,
    floors: 18,
    crest: 0.42,
  },
  {
    outline: [
      [-13226, 5079],
      [-13232, 5077],
      [-13243, 5125],
      [-13253, 5166],
      [-13254, 5215],
      [-13245, 5246],
      [-13229, 5260],
      [-13220, 5266],
      [-13213, 5254],
      [-13226, 5245],
      [-13237, 5228],
      [-13241, 5200],
      [-13240, 5168],
      [-13230, 5127],
      [-13219, 5078],
    ],
    turn: 7,
    floors: 15,
    crest: 0.55,
  },
  {
    outline: [
      [-13229, 4857],
      [-13243, 4834],
      [-13253, 4865],
      [-13252, 4907],
      [-13237, 4949],
      [-13221, 4981],
      [-13208, 5017],
      [-13205, 5051],
      [-13207, 5084],
      [-13190, 5085],
      [-13187, 5051],
      [-13190, 5014],
      [-13201, 4974],
      [-13218, 4939],
      [-13231, 4904],
      [-13233, 4869],
    ],
    turn: 8,
    floors: 19,
    crest: 0.5,
  },
  {
    outline: [
      [-13224, 4841],
      [-13207, 4812],
      [-13179, 4784],
      [-13140, 4773],
      [-13104, 4778],
      [-13078, 4799],
      [-13035, 4821],
      [-12990, 4818],
      [-12968, 4802],
      [-12982, 4787],
      [-13014, 4800],
      [-13049, 4793],
      [-13081, 4769],
      [-13119, 4753],
      [-13162, 4755],
      [-13208, 4780],
      [-13237, 4820],
    ],
    turn: 8,
    floors: 23,
    crest: 0.42,
  },
];
const FLOOR = 2.95;

const middle = (p: P2, q: P2): P2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
function wave(kit: Kit, w: (typeof WAVES)[number]): void {
  const n = 26;
  const pairs = sides(here(MARINA, w.outline), w.turn, n);
  // Every storey ends a little earlier than the one below: a stair of terraces up to the crest.
  const height = (t: number): number => {
    const away = t < w.crest ? (w.crest - t) / w.crest : (t - w.crest) / (1 - w.crest);
    return Math.max(
      3,
      Math.round(w.floors * (0.16 + 0.84 * Math.cos((away * Math.PI) / 2) ** 0.8)),
    );
  };
  for (let i = 0; i < n; i++) {
    const [[a, d], [b, c]] = [pairs[i]!, pairs[i + 1]!];
    const cell: P2[] = [a, b, c, d];
    const floors = height((i + 0.5) / n);
    const top = floors * FLOOR;
    kit.far("white").walls(cell, { from: -8, to: top });
    kit.near("concrete").walls(cell, { from: -8, to: top });
    for (const [p, q, e] of [
      [a, b, d],
      [d, c, a],
    ] as const) {
      const out: V3 = [p[0] - e[0], 0, p[1] - e[1]];
      const l = Math.hypot(out[0], out[2]) || 1;
      const move = ([x, z]: P2, k: number, y: number): V3 => [
        x + (out[0] / l) * k,
        y,
        z + (out[2] / l) * k,
      ];
      for (let f = 0; f < floors; f++) {
        const y = f * FLOOR;
        // Dark behind, the white parapet of the balcony before it.
        kit
          .near("glass")
          .facing(
            [
              move(p, 0.06, y + 1),
              move(q, 0.06, y + 1),
              move(q, 0.06, y + 2.6),
              move(p, 0.06, y + 2.6),
            ],
            out,
          );
        kit
          .near("white")
          .facing(
            [move(p, 1.5, y), move(q, 1.5, y), move(q, 1.5, y + 1.15), move(p, 1.5, y + 1.15)],
            out,
          );
        kit
          .near("white")
          .facing(
            [
              move(p, 0, y + 1.1),
              move(q, 0, y + 1.1),
              move(q, 1.5, y + 1.15),
              move(p, 1.5, y + 1.15),
            ],
            [0, 1, 0],
          );
      }
    }
    if (i % 3 === 1) {
      const [u, v] = [middle(a, d), middle(b, c)];
      kit.solid([u[0], -4, u[1]], [v[0], -4, v[1]], 20, top + 3);
    }
  }
}
const marina: Model = {
  id: "marina-pyramids",
  marks: [9],
  at: MARINA,
  far: 4000,
  build(kit) {
    for (const w of WAVES) wave(kit, w);
    // The harbour between them.
    let k = 0;
    for (const x of [30, 70, 110])
      for (let z = -150; z <= 30; z += 12)
        for (const side of [-1, 1]) {
          k++;
          if (k % 5 === 0) continue;
          yacht(
            kit,
            [x + side * 10, -12, z],
            side > 0 ? 0 : Math.PI,
            12 + (k % 4) * 2,
            k % 3 === 0,
          );
        }
  },
};

export const COAST: readonly Model[] = [
  trophy,
  eze,
  ferrat,
  garoupe,
  ephrussi,
  negresco,
  nicholas,
  nice,
  carre,
  marina,
];
