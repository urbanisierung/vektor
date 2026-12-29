/** Green Wave's Rome on this map, in groups as one sees them from the air, and what a pilot sees besides: whole churches, the Pantheon. */
import type { V3 } from "@vektor/shell";
import { inset, placed, portico } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type Outline, type P2, rect } from "../kit/shape";
import { together } from "../kit/together";
import { ROME } from "../rome";
import { hall, windows } from "../venice/parts";

/** Longitude and latitude of the middle of each map, metres to a degree there. */
const [OLD, NEW] = [
  [12.48, 41.896],
  [12.38, 41.84],
] as const;
const wide = (latitude: number): number => 111_320 * Math.cos((latitude * Math.PI) / 180);
/** From a place on Green Wave's map to the same on this one. */
export const here = (x: number, z: number): P2 => [
  (OLD[0] + x / wide(OLD[1]) - NEW[0]) * wide(NEW[1]),
  (NEW[1] - OLD[1]) * 111_050 + z,
];
/** `places/latium.json` has the heights of the old map around them, so they stand on the same ground. */
const by = ({ at: [x, , z] }: Model): V3 => {
  const [a, b] = here(x, z);
  return [a - x, 0, b - z];
};
const old = (...ids: string[]): Model[] =>
  ids.map((id) => {
    const found = ROME.find((m) => m.id === id);
    if (!found) throw new Error(`no ${id} in Rome`);
    return found;
  });
const group = (
  id: string,
  at: V3,
  ids: string[],
  far: number,
  marks: readonly number[] = [],
  more?: (kit: Kit) => void,
): Model => {
  const model = together(id, at, old(...ids), by, more);
  return { ...model, far, marks: [...model.marks!, ...marks] };
};

const from =
  ([x, , z]: V3) =>
  (points: Outline): P2[] =>
    points.map(([a, b]) => [a - x, b - z]);

/** Plastered walls over an outline of the map with a cornice and a low roof of tiles that leaves room for a dome. */
function body(kit: Kit, outline: Outline, ground: number, eaves: number, rise = 2.5): void {
  kit.both("floodCream").walls(outline, { from: ground - 5, to: eaves, top: false });
  kit
    .near("floodStoneMid")
    .walls(inset(outline, -0.5), { from: eaves - 1, to: eaves, bottom: true, top: false });
  kit.both("clayRoof").walls(inset(outline, -0.6), {
    from: eaves,
    to: eaves + rise,
    into: inset(outline, rise * 2),
  });
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 9) return;
    const row = { n: Math.floor(long / 6), long, wide: 2, foot: 0, spring: 3, top: 4 };
    const [p, q] = clockwise(outline) ? [a, b] : [b, a];
    windows(kit, p, q, eaves - 6.5, "floodStoneMid", row);
  });
}
const clockwise = (o: Outline): boolean =>
  o.reduce((sum, [x, z], i) => {
    const [u, v] = o[(i + 1) % o.length]!;
    return sum + x * v - u * z;
  }, 0) > 0;

const NAVONA: V3 = [7720, 18, -6547];
/** The churches of the old town whose domes one sees from everywhere. */
const oldTown = group(
  "piazza-navona",
  NAVONA,
  ["sant-andrea", "catinari", "chiesa-nuova", "san-carlo-corso", "sant-agnese", "gesu"],
  1300,
  [13],
  (kit) => {
    const put = from(NAVONA);
    const g = 0;
    body(
      kit,
      put([
        [7812.4, -6197.6],
        [7814.3, -6180.7],
        [7823.5, -6175.9],
        [7832.6, -6180.9],
        [7834.3, -6197.6],
        [7846.6, -6197.6],
        [7846.6, -6220.7],
        [7841.3, -6220.7],
        [7841.3, -6262.5],
        [7804.9, -6262.5],
        [7804.9, -6221.3],
        [7800.4, -6221.3],
        [7800.4, -6197.6],
      ]),
      g,
      17,
    );
    const nave = (x: number, z: number, y: number, yaw: number, w: number, long: number) =>
      hall(kit, [x - NAVONA[0], g, z - NAVONA[2]], yaw, {
        wide: w,
        long,
        eaves: y - NAVONA[1] - 3,
        rise: 3.5,
        wall: "floodStoneMid",
        from: 5,
      });
    nave(7823, -6220, 45.2, 0, 19, 84);
    nave(7823.4, -6209, 45.2, Math.PI / 2, 19, 45);
    // Its front of travertine looks north to the street.
    kit.both("floodStone").box([103, 14, -6262.5 - NAVONA[2]], [36, 30, 2]);
    body(
      kit,
      put([
        [7418.8, -6517.5],
        [7408.2, -6519],
        [7406.7, -6524.3],
        [7399.9, -6527.8],
        [7393.1, -6524.3],
        [7390.9, -6515.4],
        [7382.1, -6517],
        [7376.3, -6464],
        [7410.4, -6459.9],
      ]),
      g,
      15,
    );
    nave(7395.5, -6493, 41.9, 0.11, 17, 62);
    nave(7397.7, -6510, 41.9, Math.PI / 2 + 0.11, 15, 34);
    body(
      kit,
      put([
        [8156.9, -7278],
        [8153.9, -7287.5],
        [8089.9, -7279.1],
        [8091.2, -7271.1],
        [8081.2, -7264.5],
        [8078.8, -7258.8],
        [8079.6, -7250.1],
        [8088.1, -7241.2],
        [8098.7, -7239.9],
        [8099.8, -7233.2],
        [8107, -7234.2],
        [8108.1, -7225.8],
        [8122.8, -7216.4],
        [8162.7, -7222.7],
        [8160.1, -7276.3],
      ]),
      6,
      21,
    );
    nave(8125, -7251, 48.4, Math.PI / 2 - 0.1, 20, 74);
    nave(8101, -7253, 48.4, -0.1, 18, 48);
    body(
      kit,
      put([
        [7693.7, -6553.1],
        [7658.7, -6551],
        [7660.8, -6492.1],
        [7697.6, -6494],
        [7694.3, -6544.4],
      ]),
      g,
      20,
      1,
    );
    body(
      kit,
      put([
        [8233.5, -6218.2],
        [8244.9, -6179.4],
        [8321.4, -6201.8],
        [8310, -6240.6],
      ]),
      1,
      16,
    );
    const turn = Math.atan2(-22.4, 76.5);
    nave(8277.4, -6210, 44.8, Math.PI / 2 + turn, 19, 78);
    nave(8284.4, -6211, 44.8, turn, 19, 40);
    for (const [x, z, y, h, r] of [
      [7823, -6207.8, 45, 46, 20],
      [7397.7, -6509.8, 41, 23, 12],
      [8101.3, -7248.8, 48, 38, 18],
      [7675.9, -6526.8, 39, 37, 17],
      [8284.4, -6210.8, 44, 34, 18],
    ] as const)
      kit.solid(
        [x - NAVONA[0], y - NAVONA[1] - 6, z - NAVONA[2]],
        [x - NAVONA[0], y - NAVONA[1] + h, z - NAVONA[2]],
        r,
      );
  },
);

const FORUM: V3 = [8850, 19, -5850];
const forum = group(
  "roman-forum",
  FORUM,
  [
    "maxentius",
    "palatine-severan",
    "forum-saturn",
    "forum-castor",
    "forum-antoninus",
    "luca-martina",
  ],
  1100,
  [16],
  (kit) =>
    body(
      kit,
      from(FORUM)([
        [8732.8, -5898.4],
        [8733.7, -5903.6],
        [8735, -5910.5],
        [8724, -5923.2],
        [8714.8, -5924.8],
        [8695.6, -5911],
        [8694.2, -5893.1],
        [8701.6, -5884.9],
        [8716.1, -5888],
      ]),
      0,
      21,
    ),
);

const HILL: V3 = [8518.7, 20, -6070.8];
const vittoriano = group(
  "vittoriano",
  HILL,
  ["vittoriano", "trajan", "forum-ulpia", "loreto", "nome-di-maria"],
  1500,
  [15],
  (kit) => {
    const put = from(HILL);
    body(
      kit,
      put([
        [8614.8, -6211.6],
        [8605.3, -6228.8],
        [8587.3, -6220.3],
        [8597.1, -6202],
      ]),
      2,
      16,
      1.4,
    );
    body(
      kit,
      put([
        [8656.1, -6238.5],
        [8651.8, -6230.3],
        [8658.2, -6218.6],
        [8667.3, -6216.6],
        [8679.3, -6223.1],
        [8683, -6231.9],
        [8676.8, -6243.2],
        [8664.3, -6243.7],
      ]),
      2,
      21,
      1.4,
    );
  },
);

const THEATRE: V3 = [8235, 15, -5700];
const marcellus = group(
  "theatre-of-marcellus",
  THEATRE,
  ["marcellus", "synagogue", "round-temple", "portunus"],
  1000,
  [17],
  (kit) =>
    body(
      kit,
      from(THEATRE)([
        [8120.5, -5753.4],
        [8134.8, -5749.1],
        [8143, -5751],
        [8151.8, -5771.6],
        [8147.7, -5778.4],
        [8126.3, -5788.7],
        [8111.7, -5787.6],
        [8103, -5767.4],
        [8107.1, -5760.7],
      ]),
      0,
      20,
      1.4,
    ),
);

const PANTHEON: V3 = [8031, 17, -6498.5];
const pantheon: Model = {
  id: "pantheon",
  marks: [14],
  at: PANTHEON,
  bearing: -3.7,
  far: 1100,
  build(kit) {
    const r = 28.4;
    const o: V3 = [0, 0, 0];
    kit.both("floodBrick").lathe(
      o,
      [
        [-4, r],
        [30.2, r],
      ],
      48,
    );
    for (const y of [12.5, 21.4, 29.6])
      kit.near("floodStoneMid").lathe(
        [0, y, 0],
        [
          [0, r],
          [0.1, r + 0.7],
          [0.8, r + 0.9],
          [0.9, r],
        ],
        48,
      );
    // Seven steps of concrete, then the shallow cap of old lead, open in the middle.
    const steps: P2[] = [[30.2, r]];
    for (let i = 0; i < 7; i++) {
      const [q, y] = [26.6 - i * 1.25, 31.4 + i * 1.05];
      steps.push([y, q], [y, q - 1.2]);
    }
    kit
      .both("floodLead")
      .lathe(o, [...steps, [40.6, 15], [42, 10.5], [42.9, 6.6], [43.3, 4.6], [42, 4.5]], 48);
    kit.both("black").flat(circle(0, 0, 4.7, 20), 42);
    kit.both("floodBrickDim").box([0, 14, -28.5], [34, 34, 8]);
    kit.both("clayRoof").walls(rect(0, -28.5, 35, 9), { from: 31, to: 31.6 });
    portico(kit, [0, 1, -32], 0, 8, 33.5, 12.6, 15.6, 7.8, "floodStone");
    placed(kit.near("floodStone"), [0, 1, -36.5], 0, (s) => {
      for (const x of [-15.6, -6.7, 6.7, 15.6])
        for (const z of [0, -5])
          s.lathe(
            [x, 0, z],
            [
              [0, 0.95],
              [0.6, 0.75],
              [11.4, 0.62],
              [12.6, 1],
            ],
            8,
          );
    });
    kit.both("clayRoof").walls(rect(0, -39.6, 35.4, 17.4), {
      from: 15.6,
      to: 23.9,
      into: rect(0, -39.6, 0.4, 17.4),
      top: false,
    });
    kit.near("black").box([0, 7, -32.6], [6, 11.8, 0.3]);
    kit.solid([0, 0, 0], [0, 41, 0], 50);
    kit.solid([0, 0, -39], [0, 20, -39], 33, 15);
  },
};

const PETER: V3 = [6222.6, 30, -6902.8];
const peter = group("st-peters", PETER, ["st-peters"], 1700, [], (kit) => {
  const [x, z] = [6085.5 - PETER[0], 0];
  kit.solid([x, 0, z], [x, 60, z], 100);
  kit.solid([x, 60, z], [x, 118, z], 46);
  kit.solid([x, 118, z], [x, 141, z], 9);
});
const SQUARE: V3 = [6407.8, 21, -6910.8];
const square = group("st-peters-square", SQUARE, ["st-peters-square"], 1100, [], (kit) =>
  // The obelisk.
  kit.solid([0, 0, 0], [0, 40, 0], 5),
);

const CASTLE: V3 = [7161.5, 15, -7000.8];
const castle = group(
  "castel-sant-angelo",
  CASTLE,
  ["castel-sant-angelo", "passetto", "ponte-sant-angelo"],
  1200,
);

const ARENA: V3 = [9290, 21.4, -5580];
const arena = group("colosseum", ARENA, ["colosseum", "arch-constantine", "venus-roma"], 1600);

export const CITY: readonly Model[] = [
  arena,
  forum,
  vittoriano,
  marcellus,
  pantheon,
  oldTown,
  peter,
  square,
  castle,
];
