/** Lighthouses, churches and houses along the Seine's mouth and the coast. */
import { crown, gabled, tower, windows } from "../allgaeu/parts";
import { block, inset } from "../karlsruhe/parts";
import { lighthouse, minster, spire } from "../kit/minster";
import { ERASE, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";

/** A chapel for the sailors on the edge over the beach; put up again after the war. */
const chapel: Model = {
  id: "sailors-chapel",
  marks: [1],
  at: [-1769, 59.5, -12_892],
  bearing: -8,
  far: 2200,
  build(kit) {
    minster(kit, {
      wall: "dryStone",
      roof: "slate",
      deep: 30,
      nave: { from: -8, to: 5, wide: 7.5, eaves: 5.5, rise: 5 },
      apse: 3.2,
      bay: 3.2,
      towers: [{ x: -6.2, z: 0, side: 2.6, walls: 11, top: 18, sides: 8 }],
    });
  },
};

const antifer: Model = {
  id: "phare-antifer",
  marks: [2],
  at: [-4662, 92.5, -9826],
  far: 2400,
  build(kit) {
    lighthouse(kit, { high: 38, r: 4.4, wall: "limestone", head: "red", sides: 8 });
    kit.both("limestone").walls(rect(16, 1, 32, 11), { from: -40, to: 7, top: false });
    kit.both("slate").walls(inset(rect(16, 1, 32, 11), -0.5), {
      from: 7,
      to: 11,
      into: rect(16, 1, 23, 0.4),
    });
    windows(kit, rect(16, 1, 32, 11), [{ y: 2.4, w: 1.2, h: 2.4, bay: 4, flat: true }]);
    kit.both("limestone").walls(circle(0, 0, 9, 8), { from: -40, to: 0.3 });
  },
};
const heve: Model = {
  id: "phare-la-heve",
  marks: [3],
  at: [-11_599, 97, 9171],
  far: 2400,
  build(kit) {
    lighthouse(kit, { high: 32, r: 4.6, wall: "marble", head: "red", sides: 8 });
    kit.both("marble").walls(rect(0, 3, 13, 9), { from: -4, to: 5 });
  },
};

/** Auguste Perret's church of bare concrete: a tower like a lighthouse, all coloured glass inside. */
const joseph: Model = {
  id: "saint-joseph",
  marks: [4],
  at: [-9293, 8.8, 11_552],
  bearing: 2,
  far: 2800,
  build(kit) {
    const wall = "perret";
    kit.both(wall).walls(rect(0, 0, 41, 41), { from: -4, to: 14 });
    kit.both(wall).walls(rect(-25, 0, 9, 24), { from: -4, to: 12 });
    kit.both(wall).walls(rect(27, 0, 13, 27), { from: -4, to: 12 });
    kit.both(wall).walls(rect(0, 0, 30, 30), { from: 14, to: 24 });
    const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);
    kit.both(wall).walls(rect(0, 0, 25, 25), { from: 24, to: 34, into: eight(8.3), top: false });
    // Eight sides, floor after floor of small panes, each a little narrower.
    const floors: readonly (readonly [number, number, number])[] = [
      [34, 72, 7.9],
      [72, 78, 7],
      [78, 86, 6.2],
      [86, 94, 4.9],
      [94, 99, 3.3],
    ];
    for (const [from, to, r] of floors) {
      kit.both(wall).walls(eight(r), { from, to });
      windows(
        kit,
        eight(r),
        Array.from({ length: Math.floor((to - from) / 4.2) }, (_, i) => ({
          y: from + 1 + i * 4.2,
          w: 0.72,
          h: 2.9,
          bay: 1.25,
          flat: true,
          frame: wall,
          pane: i % 3 === 1 ? ("glassBlue" as const) : ("warmWindow" as const),
        })),
        { least: 1.5 },
      );
      kit.near(wall).walls(eight(r + 0.5), { from: to - 0.6, to, bottom: true });
    }
    for (const w of [41, 30])
      windows(
        kit,
        rect(0, 0, w, w),
        [0, 3.6, 7].map((y) => ({
          y: (w === 41 ? 2 : 14.6) + y * (w === 41 ? 1 : 0.8),
          w: 1,
          h: 2.4,
          bay: 2.2,
          flat: true,
          frame: wall,
        })),
      );
    kit.both("lampWindow").walls(eight(1.8), { from: 99, to: 103 });
    kit.both(wall).bar([0, 102, 0], [0, 107, 0], 0.5);
    kit.solid([0, 12, -20], [0, 12, 20], 41, 26, STAND);
    kit.solid([0, 24, 0], [0, 104, 0], 15, 15, STAND);
  },
};

/** Oscar Niemeyer's volcano: two white shells without a straight wall. */
const volcan: Model = {
  id: "volcan",
  marks: [5],
  at: [-8879, 8, 11_622],
  far: 2200,
  build(kit) {
    const shell = (
      x: number,
      z: number,
      r: number,
      high: number,
      top: number,
      lean: number,
    ): void => {
      const n = 28;
      const ring = (t: number): [number, number, number][] =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = ((i % n) / n) * Math.PI * 2;
          const wide = top + (r - top) * (1 - t) ** 2.2;
          // Cut off at a slant.
          const y = -3 + (high + 3 + Math.cos(a) * lean * t) * t;
          return [x + Math.cos(a) * wide + lean * 0.4 * t, y, z + Math.sin(a) * wide] as [
            number,
            number,
            number,
          ];
        }).toReversed();
      const rows = Array.from({ length: 9 }, (_, i) => ring(i / 8));
      kit.both("eyeWhite").grid(rows);
      kit
        .both("roofPale")
        .walls(circle(x + lean * 0.4, z, top * 0.98, n), { from: high * 0.5, to: high * 0.9 });
      kit.solid([x, 0, z], [x, high, z], r, r);
    };
    shell(0, 0, 33, 27, 15, 5);
    shell(-53, -46, 23, 11, 11, 2);
    kit.both("roofPale").walls(rect(-30, -24, 128, 96), { from: -1, to: 0.35 });
  },
};

const townHall: Model = {
  id: "hotel-de-ville-du-havre",
  scenery: true,
  marks: [6],
  at: [-8814, 9.5, 11_192],
  bearing: 2,
  far: 2400,
  build(kit) {
    const wall = "perret";
    const rows = (from: number, to: number) =>
      Array.from({ length: Math.floor((to - from) / 4) }, (_, i) => ({
        y: from + 1 + i * 4,
        w: 1.5,
        h: 2.6,
        bay: 2.9,
        flat: true,
        frame: wall as "perret",
      }));
    for (const [x, z, w, d, h] of [
      [4, 12, 92, 24, 18],
      [-6, -14, 104, 22, 14],
      [38, -2, 20, 50, 16],
    ] as const) {
      kit.both(wall).walls(rect(x, z, w, d), { from: -4, to: h });
      windows(kit, rect(x, z, w, d), rows(0, h));
    }
    const shaft = rect(-36, 12, 20, 22);
    kit.both(wall).walls(shaft, { from: 0, to: 66 });
    windows(kit, shaft, rows(18, 64));
    kit.both(wall).walls(rect(-36, 12, 13, 14), { from: 66, to: 72 });
    kit.solid([-42, 8, 0], [50, 8, 0], 46, 22, STAND);
    kit.solid([-36, 0, 12], [-36, 72, 12], 20, 22, STAND);
  },
};

/** Shipwrights built it: two hulls side by side, upside down; the bells hang in a tower of their own across the square. */
const catherine: Model = {
  id: "sainte-catherine",
  marks: [7, 8],
  at: [185, 9.5, 19_305],
  bearing: 6,
  far: 1800,
  build(kit) {
    for (const z of [-5.8, 5.8]) {
      gabled(
        kit,
        [
          [-21, z - 5.8],
          [-21, z + 5.8],
          [21, z + 5.8],
          [21, z - 5.8],
        ],
        { from: -10, eaves: 8, rise: 9, wall: "woodDark", roof: "shingleOld", trim: "woodDark" },
      );
    }
    windows(kit, rect(0, 0, 42, 23.2), [
      { y: 2.5, w: 1.5, h: 4, bay: 5, pane: "domGlass", frame: "marble" },
    ]);
    spire(
      kit,
      { x: -3, z: -5.8, side: 2.6, walls: 21, top: 27, sides: 4 },
      "woodDark",
      "shingleOld",
      "woodDark",
      12,
    );
    const [x, z] = [-50, -4];
    kit.both("dryStone").walls(rect(x, z, 11, 11), { from: -12, to: 9 });
    kit
      .both("shingleOld")
      .walls(rect(x, z, 14, 14), { from: 7, to: 13, into: rect(x, z, 7.4, 7.4) });
    spire(
      kit,
      { x, z, side: 7, walls: 20, top: 34, sides: 4, rows: [14.5] },
      "woodDark",
      "shingleOld",
      "woodDark",
      8,
    );
  },
};

const abbey: Model = {
  id: "fecamp",
  marks: [9],
  at: [10_924, 21, -17_806],
  bearing: -20,
  far: 2400,
  build(kit) {
    minster(kit, {
      wall: "limestone",
      roof: "slate",
      nave: { from: -62, to: 46, wide: 13, eaves: 23, rise: 10 },
      aisles: { wide: 27, eaves: 11 },
      arms: { x: 8, wide: 13, long: 42, eaves: 23, rise: 10 },
      apse: 6.5,
      buttresses: true,
      towers: [
        { x: 8, z: 0, side: 12, walls: 44, top: 60, rows: [34] },
        { x: -60, z: -8.5, side: 7, walls: 24, top: 29 },
        { x: -60, z: 8.5, side: 7, walls: 24, top: 29 },
      ],
    });
    // Chapels like a wreath around the choir.
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * 2.4;
      const [x, z] = [44 + Math.cos(a) * 13, Math.sin(a) * 13];
      kit.both("limestone").walls(circle(x, z, 4.4, 8), { from: -4, to: 9, top: false });
      kit
        .both("slate")
        .walls(circle(x, z, 4.8, 8), { from: 9, to: 14, into: circle(x, z, 0.1, 8) });
    }
  },
};

/** A liqueur merchant's dream of 1888: Gothic and Renaissance in one house. */
const benedictine: Model = {
  id: "liqueur-palace",
  marks: [10],
  at: [9940, 17.5, -18_216],
  bearing: -19,
  far: 2000,
  build(kit) {
    const wall = "limestone";
    const wing = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      eaves: number,
      rise: number,
      steps = 0,
    ): void => {
      const along: [P2, P2, P2, P2] =
        x1 - x0 > z1 - z0
          ? [
              [x0, z0],
              [x0, z1],
              [x1, z1],
              [x1, z0],
            ]
          : [
              [x0, z0],
              [x1, z0],
              [x1, z1],
              [x0, z1],
            ];
      gabled(kit, along, { from: -4, eaves, rise, wall, roof: "slate", steps });
      windows(
        kit,
        along,
        [
          { y: 2, w: 1.4, h: 3.2, bay: 4, twin: true },
          { y: 8, w: 1.4, h: 3.2, bay: 4, twin: true },
        ].filter((r) => r.y + 3.5 < eaves),
        { least: 8 },
      );
    };
    wing(-48, 50, 14, 30, 13, 9);
    wing(-48, -32, -32, 30, 13, 9, 5);
    wing(34, 50, -28, 30, 13, 9, 5);
    wing(-10, 10, 8, 38, 17, 12, 6);
    wing(-32, 34, -32, -18, 9, 7);
    spire(
      kit,
      { x: 0, z: 20, side: 7, walls: 32, top: 54, sides: 8, pinnacles: true, rows: [26] },
      wall,
      "slate",
      "marble",
      10,
    );
    for (const [x, z, r, h] of [
      [-48, 30, 3.2, 20],
      [50, 30, 3.2, 20],
      [-10, 38, 2, 24],
      [10, 38, 2, 24],
      [-32, -32, 2.6, 17],
    ] as const)
      tower(kit, {
        x,
        z,
        r,
        from: -4,
        to: h,
        wall,
        roof: 9,
        cover: "slate",
        slits: [5, 11],
        around: 5,
      });
    crown(kit, "marble", rect(1, 22, 98, 16), 13.2, 0.8);
  },
};

/** Container cranes at the port outside the locks, arms up or out over the water. */
const cranes: Model = {
  id: "cranes-port-2000",
  scenery: true,
  at: [-5700, 2.4, 15_004],
  bearing: 12.5,
  far: 3200,
  build(kit) {
    for (let i = 0; i < 9; i++) {
      const x = -820 + i * 205 + (i % 3) * 22;
      const s = kit.near(i % 4 === 3 ? "steelWhite" : "craneBlue");
      const f = kit.far(i % 4 === 3 ? "steelWhite" : "craneBlue");
      const up = i % 3 === 0;
      for (const shape of [s, f]) {
        const w = shape === f ? 2.4 : 1.6;
        for (const dx of [-11, 11]) {
          shape.bar([x + dx, 0, -15], [x + dx * 0.8, 52, -15], w);
          shape.bar([x + dx, 0, 15], [x + dx * 0.8, 46, 15], w);
          shape.bar([x + dx * 0.9, 24, -15], [x + dx * 0.9, 24, 15], w);
        }
        for (const dx of [-3.4, 3.4]) {
          shape.bar([x + dx, 46, -42], [x + dx, 46, 18], 1.4, 2.6);
          if (up) shape.bar([x + dx, 46, 18], [x + dx, 104, 42], 1.3, 2.2);
          else shape.bar([x + dx, 46, 18], [x + dx, 46, 84], 1.3, 2.2);
        }
        shape.bar([x, 46, 13], [x, 76, 12], 1.8);
        shape.bar([x - 9, 46, 15], [x + 9, 46, 15], 1.6);
        shape.bar([x - 9, 52, -15], [x + 9, 52, -15], 1.6);
      }
      s.bar([x, 76, 12], up ? [x, 90, 36] : [x, 47, 66], 0.4);
      s.bar([x, 76, 12], [x, 47, -38], 0.4);
      kit.near("marble").box([x, 51, -24], [8, 6, 14]);
      kit.solid([x, 50, -42], [x, 50, up ? 20 : 84], 8, 6);
      kit.solid([x, 0, 0], [x, 48, 0], 22, 30);
    }
    kit.both("concrete").walls(rect(0, -128, 1900, 292), { from: -9, to: 0 });
    kit.solid([-950, -2, -128], [950, -2, -128], 292, 4, ERASE | STAND);
    // Boxes in the yard behind them.
    const paints = ["containerBlue", "containerRed", "containerGrey", "craneBlue"] as const;
    for (let i = 0; i < 300; i++) {
      const [col, row] = [i % 50, Math.floor(i / 50)];
      const high = 1 + ((i * 7919) % 4);
      if ((i * 31) % 11 === 0) continue;
      kit
        .both(paints[(i * 13 + row * 5) % 4]!)
        .walls(block(-860 + col * 34, -96 - row * 24, 30, 12, 0), { from: -1, to: high * 2.6 });
    }
  },
};

export const TOWNS: readonly Model[] = [
  chapel,
  antifer,
  heve,
  joseph,
  volcan,
  townHall,
  catherine,
  abbey,
  benedictine,
  cranes,
];
