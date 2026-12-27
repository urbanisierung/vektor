import { readFile } from "node:fs/promises";
import { Field, STREET_CELLS, STREET_ROOFS, STREET_TOPS, StreetFlag } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildGround, onManhattan } from "./ground";
import { MODELLED } from "./modelled";
import { Area, cornerOf, Extra, readTile, type Tile, unpack } from "./tile";

type Ring = [number, number][];
interface Made {
  areas?: [number, ...Ring[]][];
  /** kind, level, width in metres, points, then way, decimetres per point and the bridge's id. */
  roads?: [number, number, number, Ring, number?, number[]?, number?][];
  /** top and base in metres, ground in metres, kind, rings. */
  buildings?: [number, number, number, number, ...Ring[]][];
}

const rings = (list: Ring[][]) => ({
  rings: new Uint16Array(list.map((p) => p.length)),
  sizes: new Uint16Array(list.flat().map((r) => r.length)),
  points: new Int16Array(list.flat(2).flatMap(([x, z]) => [x * 8, z * 8])),
});

/** A tile from outlines in metres from its corner. */
function tile({ areas = [], roads = [], buildings = [] }: Made): Tile {
  return {
    areas: { ...rings(areas.map(([, ...r]) => r)), kind: new Uint8Array(areas.map((a) => a[0])) },
    roads: {
      sizes: new Uint16Array(roads.map((r) => r[3].length)),
      points: new Int16Array(roads.flatMap((r) => r[3]).flatMap(([x, z]) => [x * 8, z * 8])),
      kind: new Uint8Array(roads.map((r) => r[0])),
      level: new Uint8Array(roads.map((r) => r[1])),
      width: new Uint8Array(roads.map((r) => r[2] * 4)),
      way: new Uint8Array(roads.map((r) => r[4] ?? 0)),
      height: new Int16Array(roads.flatMap((r) => r[5] ?? r[3].map(() => 0))),
      bridge: new Uint8Array(roads.map((r) => r[6] ?? 0)),
    },
    buildings: {
      ...rings(buildings.map(([, , , , ...r]) => r)),
      top: new Uint16Array(buildings.map((b) => b[0] * 10)),
      base: new Uint16Array(buildings.map((b) => b[1] * 10)),
      ground: new Int16Array(buildings.map((b) => b[2] * 10)),
      kind: new Uint8Array(buildings.map((b) => b[3])),
      roof: new Uint8Array(buildings.length),
      roofHeight: new Uint16Array(buildings.length),
      mark: new Uint8Array(buildings.length),
      colour: new Uint16Array(buildings.length),
      roofColour: new Uint16Array(buildings.length),
      material: new Uint8Array(buildings.length),
      roofTurn: new Uint8Array(buildings.length),
      floors: new Uint8Array(buildings.length),
    },
    trees: new Int16Array(0),
  };
}

const rect = (x: number, z: number, w: number, d: number): Ring => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
];
const low = (v: number) => (v << 16) >> 16;
const place = (v: number) => [low(v) / 8, (v >> 16) / 8] as const;
/** New Jersey and Midtown. */
const JERSEY = [10, 20] as const;
const MIDTOWN = [18, 18] as const;

const pieces = (words: Uint32Array) =>
  Array.from({ length: words.length / 6 }, (_, i) => {
    const w = words.subarray(i * 6, i * 6 + 6);
    return {
      from: place(w[0]!),
      to: place(w[1]!),
      along: (w[2]! & 0xffff) / 8,
      length: (w[2]! >>> 16) / 8,
      width: (w[3]! & 0xff) / 4,
      kind: (w[3]! >>> 8) & 0xff,
      setback: [((w[3]! >>> 16) & 0xff) / 4, (w[3]! >>> 24) / 4],
      flags: w[4]! >>> 16,
      heights: [low(w[5]!) / 10, (w[5]! >> 16) / 10],
    };
  });

it("knows Manhattan from what is around it", () => {
  expect(onManhattan(-1310, -3098)).toBe(true); // Times Square
  expect(onManhattan(2100, -8950)).toBe(true); // Harlem
  expect(onManhattan(-3850, 3000)).toBe(true); // Battery
  expect(onManhattan(-2150, 3700)).toBe(false); // Brooklyn Heights
  expect(onManhattan(-5060, -1555)).toBe(false); // Hoboken
  expect(onManhattan(1690, -3550)).toBe(false); // Roosevelt Island
  expect(onManhattan(2500, -2500)).toBe(false); // Queens
});

const covered = (words: Uint32Array) => {
  let sum = 0;
  for (let i = 0; i < words.length; i += 4) {
    const [a, b, c] = [place(words[i]!), place(words[i + 1]!), place(words[i + 2]!)];
    sum += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  }
  return sum;
};

describe("areas", () => {
  const made = tile({
    areas: [
      [Area.grass, rect(0, 0, 100, 100), rect(20, 20, 20, 20).toReversed()],
      [Area.water, rect(200, 0, 10, 10)],
      [Area.grass, rect(300, 0, 10, 10)],
    ],
  });

  it("are triangles with their holes left open, water marked", () => {
    const g = buildGround(made, ...JERSEY, true);
    expect(covered(g.areas)).toBeCloseTo(10000 - 400 + 100 + 100);
    const [first, after] = g.water;
    expect(after - first).toBe(2);
    expect(g.areas[first * 4 + 3]! & 0xff).toBe(Area.water);
    expect(g.areas[after * 4 + 3]! & 0xff).toBe(Area.grass);
    expect(g.origin).toEqual([-10240, 0]);
    expect(g.size).toBe(1024);
  });

  it("leave out the small ones from afar, but no water", () => {
    const g = buildGround(made, ...JERSEY, false);
    expect(covered(g.areas)).toBeCloseTo(9600 + 100);
  });
});

/** The pieces' lengths of two streets that meet end to start. */
function lengths(first: number, second: number): number[] {
  const made = tile({
    roads: [
      [
        6,
        0,
        9,
        [
          [0, 100],
          [40, 100],
        ],
        first,
      ],
      [
        6,
        0,
        9,
        [
          [90, 100],
          [40, 100],
        ],
        second,
      ],
    ],
  });
  return pieces(buildGround(made, ...JERSEY, true).roads)
    .map((p) => p.length)
    .toSorted((a, b) => a - b);
}

describe("roads", () => {
  it("leaves the sixth word empty without extras", () => {
    const ground = buildGround(
      tile({
        roads: [
          [
            6,
            0,
            9,
            [
              [100, 100],
              [200, 100],
            ],
          ],
        ],
      }),
      ...JERSEY,
      true,
    );
    expect(ground.roads[5]).toBe(0);
    expect((ground.roads[4]! >>> 16) & StreetFlag.europe).toBe(0);
  });

  it("turns the extras with a stretch that is driven backwards", () => {
    const made = tile({
      roads: [
        [
          6,
          0,
          9,
          [
            [100, 100],
            [200, 100],
          ],
        ],
        [
          6,
          0,
          9,
          [
            [300, 100],
            [200, 100],
          ],
        ],
      ],
    });
    made.roads.extra = new Uint32Array([
      (1 | (1 << Extra.start) | Extra.startLeft | (8 << Extra.startBack)) >>> 0,
      (1 | (2 << Extra.start) | Extra.startRight | (12 << Extra.startBack)) >>> 0,
    ]);
    const ground = buildGround(made, ...JERSEY, true);
    for (const at of [0, 6]) {
      expect(ground.roads[at + 5]).toBe(
        1 | (1 << Extra.start) | (2 << Extra.end) | Extra.startLeft | Extra.endLeft,
      );
      expect((ground.roads[at + 3]! >>> 16) & 0xff).toBe(4 * 4);
      expect(ground.roads[at + 3]! >>> 24).toBe(6 * 4);
      expect((ground.roads[at + 4]! >>> 16) & StreetFlag.europe).toBe(StreetFlag.europe);
    }
    // Pavements rise behind the corners, in short pieces that meet.
    const kerbs = pieces(ground.kerbs!);
    expect(kerbs[0]!.from[0]).toBe(108.5);
    expect(kerbs.at(-1)!.to[0]).toBe(289.5);
    const ends = Array.from(kerbs, (_, i) => ground.kerbs![i * 6 + 5]! >>> 8);
    expect(ends[0]).toBe(1);
    expect(ends.at(-1)).toBe(2);
    expect(ends.slice(1, -1).every((e) => e === 0)).toBe(true);
    for (const [i, p] of kerbs.entries()) {
      expect(p.flags & StreetFlag.raised).toBe(StreetFlag.raised);
      if (i) expect(p.from).toEqual(kerbs[i - 1]!.to);
      expect(Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1])).toBeLessThan(6.3);
    }
  });

  const cross = tile({
    roads: [
      [
        6,
        0,
        9,
        [
          [0, 100],
          [50, 100],
          [100, 100],
          [200, 100],
        ],
      ],
      [
        3,
        0,
        14,
        [
          [100, 0],
          [100, 100],
          [100, 200],
        ],
      ],
      [
        7,
        0,
        5,
        [
          [50, 100],
          [50, 130],
        ],
      ],
      [
        9,
        0,
        2.5,
        [
          [0, 10],
          [200, 10],
        ],
      ],
    ],
  });

  it("are stretches from junction to junction with room for what crosses", () => {
    const g = buildGround(cross, ...JERSEY, true);
    const all = pieces(g.roads);
    const home = all.filter((p) => p.kind === 6);
    // The service road does not cut the street.
    expect(home.map((p) => p.length)).toEqual([100, 100, 100, 100]);
    for (const p of home) expect([...p.setback].toSorted()).toEqual([0, 7]);
    for (const p of all.filter((q) => q.kind === 3)) {
      expect([...p.setback].toSorted()).toEqual([0, 4.5]);
      expect(p.flags & StreetFlag.pavement).toBeTruthy();
    }
    // But ends at it.
    const service = all.find((p) => p.kind === 7)!;
    expect(service.setback).toEqual([4.5, 0]);
    expect(g.paths).toBe(4);
    expect(all.slice(0, 4).every((p) => p.kind === 9 && p.length === 200)).toBe(true);
    expect(
      all
        .slice(0, 4)
        .map((p) => p.along)
        .toSorted((a, b) => a - b),
    ).toEqual([0, 50, 100, 150]);
  });

  it("chain two ends of a kind, not of two kinds", () => {
    const g = buildGround(
      tile({
        roads: [
          [
            6,
            0,
            9,
            [
              [0, 100],
              [40, 100],
            ],
          ],
          [
            6,
            0,
            9,
            [
              [90, 100],
              [40, 100],
            ],
          ],
          [
            5,
            0,
            11,
            [
              [90, 100],
              [120, 100],
            ],
          ],
        ],
      }),
      ...JERSEY,
      true,
    );
    const all = pieces(g.roads);
    expect(all.filter((p) => p.kind === 6).map((p) => p.length)).toEqual([90, 90]);
    expect(all.find((p) => p.kind === 5)!.length).toBe(30);
    for (const p of all) expect(p.setback).toEqual([0, 0]);
  });

  it("are cut to 64 m and sorted into cells", () => {
    const g = buildGround(cross, ...JERSEY, true);
    expect(g.roadCells.length).toBe((STREET_CELLS ** 2 + 1) * 2);
    const all = pieces(g.roads);
    for (let group = 0; group < 2; group++) {
      const at = group * (STREET_CELLS ** 2 + 1);
      expect(g.roadCells[at]).toBe(group ? g.paths : 0);
      expect(g.roadCells[at + STREET_CELLS ** 2]).toBe(group ? all.length : g.paths);
      for (let c = 0; c < STREET_CELLS ** 2; c++) {
        for (let i = g.roadCells[at + c]!; i < g.roadCells[at + c + 1]!; i++) {
          const { from, to } = all[i]!;
          expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeLessThanOrEqual(64);
          const x = Math.floor((from[0] + to[0]) / 2 / 128);
          const z = Math.floor((from[1] + to[1]) / 2 / 128);
          expect(z * STREET_CELLS + x).toBe(c);
        }
      }
    }
    const far = pieces(buildGround(cross, ...JERSEY, false).roads);
    expect(new Set(far.map((p) => p.kind))).toEqual(new Set([3, 6]));
  });

  it("are wide on Manhattan", () => {
    const two: Made["roads"] = [3, 6].map((kind, i) => [
      kind,
      0,
      14,
      [
        [0, i * 10],
        [50, i * 10],
      ],
    ]);
    const all = pieces(buildGround(tile({ roads: two }), ...MIDTOWN, true).roads);
    for (const p of all) {
      expect(p.flags & StreetFlag.manhattan).toBeTruthy();
      expect(p.width).toBe(p.kind === 3 ? 18 : 10);
    }
    for (const p of pieces(buildGround(tile({ roads: two }), ...JERSEY, true).roads))
      expect(p.width).toBe(14);
  });

  it("are one-way where the map says so, in the direction of driving", () => {
    const made = tile({
      roads: [0, 1, 2].map((way, i) => [
        6,
        0,
        9,
        [
          [0, i * 10],
          [50, i * 10],
        ],
        way,
      ]),
    });
    for (const at of [JERSEY, MIDTOWN] as const) {
      const all = pieces(buildGround(made, at[0], at[1], true).roads).toSorted(
        (a, b) => a.from[1] - b.from[1],
      );
      expect(all.map((p) => Boolean(p.flags & StreetFlag.oneWay))).toEqual([false, true, true]);
      expect(all.map((p) => [p.from[0], p.to[0]])).toEqual([
        [0, 50],
        [0, 50],
        [50, 0],
      ]);
    }
  });

  it("turn the setbacks round with a road driven against its points", () => {
    const g = buildGround(
      tile({
        roads: [
          [
            6,
            0,
            9,
            [
              [0, 100],
              [100, 100],
            ],
            2,
          ],
          [
            3,
            0,
            14,
            [
              [100, 0],
              [100, 100],
              [100, 200],
            ],
          ],
        ],
      }),
      ...JERSEY,
      true,
    );
    const home = pieces(g.roads)
      .filter((p) => p.kind === 6)
      .toSorted((a, b) => a.along - b.along);
    expect(home.map((p) => [p.along, p.from[0], p.to[0]])).toEqual([
      [0, 100, 50],
      [50, 50, 0],
    ]);
    for (const p of home) expect(p.setback).toEqual([7, 0]);
  });

  it("do not chain one-way roads against each other or with two-way ones", () => {
    expect(lengths(0, 0)).toEqual([90, 90]);
    expect(lengths(1, 2)).toEqual([90, 90]);
    expect(lengths(2, 1)).toEqual([90, 90]);
    expect(lengths(1, 1)).toEqual([40, 50]);
    expect(lengths(2, 2)).toEqual([40, 50]);
    expect(lengths(1, 0)).toEqual([40, 50]);
    expect(lengths(0, 2)).toEqual([40, 50]);
  });
});

const fields = (areas: Made["areas"], at: readonly [number, number] = JERSEY) => {
  const { fields: f } = buildGround(tile({ areas }), ...at, true);
  return Array.from({ length: f.length / 5 }, (_, i) => ({
    middle: place(f[i * 5]!),
    half: [(f[i * 5 + 1]! & 0xffff) / 8, (f[i * 5 + 1]! >>> 16) / 8],
    along: [low(f[i * 5 + 2]!) / 32767, (f[i * 5 + 2]! >> 16) / 32767],
    kind: f[i * 5 + 3]! & 0xffff,
  }));
};

describe("fields", () => {
  it("leaves gardens and fields of made up towns alone", () => {
    for (const kind of [Area.farm, Area.lawn, Area.setts, Area.deck])
      expect(fields([[kind, rect(0, 0, 24, 40)]])).toHaveLength(0);
  });
  it("does not guess what is played on the paved yards of a town", () => {
    const yard = tile({ areas: [[Area.paved, rect(0, 0, 36, 18)]] });
    expect(buildGround(yard, ...JERSEY, true).fields).toHaveLength(5);
    const town = { origin: [0, 0], size: 1024 } as const;
    expect(buildGround(yard, 0, 0, true, town).fields).toHaveLength(0);
  });
  it("are courts and pitches by their size", () => {
    const made = fields([
      [Area.pitch, rect(0, 0, 36, 18)],
      [Area.pitch, rect(100, 0, 15, 28)],
      [Area.pitch, rect(200, 0, 100, 60)],
    ]);
    expect(made.map((f) => f.kind)).toEqual([Field.tennis, Field.basketball, Field.football]);
    expect(made[1]!.half).toEqual([14, 7.5]);
    expect(Math.abs(made[1]!.along[1]!)).toBeCloseTo(1);
    expect(made[2]!.middle).toEqual([250, 30]);
  });

  it("split a block of courts", () => {
    const made = fields([[Area.pitch, rect(0, 0, 72, 36)]]);
    expect(made.map((f) => f.kind)).toEqual(Array(4).fill(Field.tennis));
    expect(made.map((f) => f.middle).toSorted((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([
      [18, 9],
      [18, 27],
      [54, 9],
      [54, 27],
    ]);
    for (const f of made) expect(f.half).toEqual([18, 9]);
  });

  it("find the home plate of a ball field", () => {
    const wedge: Ring = [
      [100, 100],
      [200, 100],
      [188, 150],
      [150, 188],
      [100, 200],
    ];
    const [made, ...rest] = fields([[Area.pitch, wedge]]);
    expect(rest).toEqual([]);
    expect(made!.kind).toBe(Field.baseball);
    expect(made!.middle).toEqual([100, 100]);
    expect(made!.along[0]).toBeCloseTo(Math.SQRT1_2, 2);
    expect(made!.along[1]).toBeCloseTo(Math.SQRT1_2, 2);
    expect(made!.half[0]).toBeCloseTo(27.4, 0);
  });

  it("are car parks where the map says so, also on Manhattan", () => {
    const park: Made["areas"] = [[Area.parking, rect(0, 0, 60, 45)]];
    for (const at of [JERSEY, MIDTOWN])
      expect(fields(park, at).map((f) => f.kind)).toEqual([Field.parking]);
    expect(fields([[Area.parking, rect(0, 0, 19, 19)]])).toEqual([]);
    expect(fields([[Area.parking, rect(0, 0, 300, 201)]])).toEqual([]);
    expect(fields([[Area.paved, rect(0, 0, 60, 45)]])).toEqual([]);
  });

  it("are baseball where the map says so, of any size with a corner", () => {
    const [made, ...rest] = fields([[Area.baseball, rect(100, 100, 30, 30)]]);
    expect(rest).toEqual([]);
    expect(made!.kind).toBe(Field.baseball);
    const round: Ring = Array.from({ length: 32 }, (_, i) => [
      Math.round(200 + 90 * Math.cos((i / 16) * Math.PI)),
      Math.round(200 + 90 * Math.sin((i / 16) * Math.PI)),
    ]);
    expect(fields([[Area.baseball, round]])).toEqual([]);
  });

  it("are as many courts as fit where the map says tennis or basketball", () => {
    const tennis = fields([[Area.tennis, rect(0, 0, 70, 17)]]);
    expect(tennis.map((f) => [f.kind, f.middle, f.half])).toEqual([
      [Field.tennis, [17.5, 8.5], [17.5, 8.5]],
      [Field.tennis, [52.5, 8.5], [17.5, 8.5]],
    ]);
    const small = fields([[Area.tennis, rect(0, 0, 10, 8)]]);
    expect(small.map((f) => [f.kind, f.half])).toEqual([[Field.tennis, [5, 4]]]);
    const basket = fields([[Area.basketball, rect(0, 0, 28, 32)]]);
    expect(basket.map((f) => [f.kind, f.half])).toEqual([
      [Field.basketball, [14, 8]],
      [Field.basketball, [14, 8]],
    ]);
  });
});

describe("walls, tops and roofs", () => {
  const made = tile({
    buildings: [
      [30, 0, 10, 4, rect(0, 0, 100, 16)],
      [40, 20, 10, 2, rect(200, 0, 16, 16)],
      [2, 0, 10, 2, rect(300, 0, 16, 16)],
    ],
  });

  it("stand where buildings meet the ground", () => {
    const g = buildGround(made, ...JERSEY, true);
    // Two sides of 100 m in two parts each, two of 16 m.
    expect(g.walls.length / 3).toBe(6);
    expect(g.walls[2]).toBe(300 | (4 << 16));
    expect(g.wallCells[STREET_CELLS ** 2]).toBe(6);
    expect(buildGround(made, ...JERSEY, false).walls.length).toBe(0);
  });

  it("keep the height of the roofs", () => {
    const { tops } = buildGround(made, ...JERSEY, false);
    expect(tops.length).toBe(STREET_TOPS ** 2);
    expect(tops[0]).toBe(20); // 40 m over the sea
    expect(tops[12]).toBeGreaterThan(0); // hangs in the air, still a roof
    expect(tops[STREET_TOPS * 5]).toBe(0);
  });

  it("keep the share of the ground under roofs", () => {
    const part = tile({
      buildings: [
        [30, 0, 10, 4, rect(0, 0, 8, 8)],
        [2, 0, 10, 2, rect(8, 0, 4, 4)],
        [40, 20, 10, 2, rect(16, 0, 8, 8)],
        [2, 0, 10, 2, rect(64, 8, 8, 4)],
      ],
    });
    for (const whole of [true, false]) {
      const { roofs } = buildGround(part, ...JERSEY, whole);
      expect(roofs.length).toBe(STREET_ROOFS ** 2 / 8);
      const share = (x: number, z: number) => {
        const i = z * STREET_ROOFS + x;
        return (roofs[i >> 3]! >>> ((i & 7) * 4)) & 15;
      };
      expect([share(0, 0), share(1, 0), share(2, 0), share(8, 1)]).toEqual([15, 4, 0, 8]);
    }
  });
});

const shores = (words: Uint32Array) =>
  Array.from({ length: words.length / 3 }, (_, i) => ({
    from: place(words[i * 3]!),
    to: place(words[i * 3 + 1]!),
    land: words[i * 3 + 2]!,
  }));

describe("shores", () => {
  it("have the water on their right and name what is beside it", () => {
    const g = buildGround(
      tile({
        areas: [
          [Area.water, rect(0, 0, 500, 500)],
          [Area.water, rect(600, 600, 40, 40)],
          [Area.pier, rect(100, 100, 40, 40)],
        ],
      }),
      ...JERSEY,
      true,
    );
    const all = shores(g.shores);
    // The big water's edges on the tile's border are no shores.
    expect(all.some((s) => s.from[0] === 0 && s.to[0] === 0)).toBe(false);
    for (const { from, to, land } of all) {
      const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
      const n = Math.hypot(dx, dz);
      const x = (from[0] + to[0]) / 2 - (dz / n) * 2.5;
      const z = (from[1] + to[1]) / 2 + (dx / n) * 2.5;
      const pier = x > 100 && x < 140 && z > 100 && z < 140;
      const wet = (x < 500 && z < 500) || (x > 600 && x < 640 && z > 600 && z < 640);
      expect(wet && !pier).toBe(true);
      expect(land).toBe(from[0] >= 100 && from[0] <= 140 && from[1] <= 140 ? Area.pier : 0);
    }
    const around = all.filter((s) => s.land === Area.pier);
    expect(
      around.reduce((a, s) => a + Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]), 0),
    ).toBe(160);
  });
});

describe("decks", () => {
  const road: Ring = [
    [0, 100],
    [100, 100],
    [150, 100],
    [214, 100],
    [300, 100],
  ];
  const heights = [0, 0, 120, 200, 0];

  it("keep the heights of the map, and leave to the ground what lies on it", () => {
    const g = buildGround(tile({ roads: [[1, 0, 15, road, 1, heights]] }), ...JERSEY, true);
    expect(pieces(g.roads).map((p) => [p.from[0], p.to[0]])).toEqual([
      [0, 50],
      [50, 100],
    ]);
    const up = pieces(g.decks);
    // Pieces with one end on the ground stay whole.
    expect(up.map((p) => [p.from[0], p.to[0], ...p.heights])).toEqual([
      [100, 150, 0, 12],
      [150, 182, 12, 16],
      [182, 214, 16, 20],
      [214, 300, 20, 0],
    ]);
    expect(up.map((p) => p.along)).toEqual([100, 150, 182, 214]);
    for (const p of up) {
      expect(p.length).toBe(300);
      expect(p.flags & StreetFlag.oneWay).toBeTruthy();
    }
  });

  it("turn the heights round with a road driven against its points", () => {
    const g = buildGround(tile({ roads: [[1, 1, 15, road, 2, heights]] }), ...JERSEY, true);
    const up = pieces(g.decks);
    expect(up[0]).toMatchObject({ from: [300, 100], to: [214, 100], along: 0, heights: [0, 20] });
    expect(up.at(-1)).toMatchObject({ from: [150, 100], to: [100, 100], heights: [12, 0] });
    expect(pieces(g.roads)[0]!.from).toEqual([100, 100]);
  });

  it("keep heights below the sea, and roads over water", () => {
    const g = buildGround(
      tile({
        areas: [[Area.water, rect(0, 0, 400, 200)]],
        roads: [
          [
            1,
            1,
            15,
            [
              [50, 100],
              [350, 100],
            ],
            0,
            [-5, -5],
          ],
        ],
      }),
      ...JERSEY,
      true,
    );
    expect(pieces(g.decks).length).toBe(10);
    expect(pieces(g.decks)[0]!.heights).toEqual([-0.5, -0.5]);
    expect(g.roads.length).toBe(0);
  });

  it("leave a modelled bridge to its model", () => {
    // An id that no landmark has.
    const made = tile({ roads: [[1, 1, 15, road, 0, heights, 250]] });
    expect(buildGround(made, ...JERSEY, true).decks.length).toBeGreaterThan(0);
    const modelled = MODELLED as Set<number>;
    modelled.add(250);
    try {
      expect(buildGround(made, ...JERSEY, true).decks.length).toBe(0);
    } finally {
      modelled.delete(250);
    }
  });
});

describe("real tiles", () => {
  for (const [column, row] of [
    [18, 18],
    [16, 22],
  ] as const) {
    it(`${column}_${row} becomes ground quickly`, async () => {
      const path = new URL(`../data/tiles/${column}_${row}.bin`, import.meta.url);
      const read = readTile(await unpack(new Uint8Array(await readFile(path))));
      let g = buildGround(read, column, row, true);
      let ms = Infinity;
      for (let i = 0; i < 5; i++) {
        // Time on the processor, not on the clock: other tests run beside this one and take their share.
        const start = process.cpuUsage();
        g = buildGround(read, column, row, true);
        const { user, system } = process.cpuUsage(start);
        ms = Math.min(ms, (user + system) / 1000);
      }
      const sizes = {
        triangles: g.areas.length / 4,
        roads: g.roads.length / 6,
        paths: g.paths,
        fields: g.fields.length / 5,
        walls: g.walls.length / 3,
        shores: g.shores.length / 3,
        decks: g.decks.length / 6,
      };
      console.log(`${column}_${row}`, JSON.stringify(sizes), `${ms.toFixed(1)} ms`);
      for (const n of [g.areas.length, g.roads.length, g.walls.length])
        expect(n).toBeGreaterThan(0);
      for (const p of pieces(g.roads))
        expect(Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1])).toBeLessThan(64.2);
      expect(Math.max(...g.tops)).toBeGreaterThan(20);
      expect(ms).toBeLessThan(200);
    });
  }
});

/** Between the edges of the way in the next test. */
const inWay = (x: number, z: number) => x > 104 && x < 176 && z > 96 && z < 104;
it("lays pavement where a town's dry way runs over water, with a shore along it, or beside the streets", () => {
  const [column, row] = [20, 20];
  const [x0, z0] = cornerOf(column, row);
  const dry = Array.from({ length: 11 }, (_, i) => [x0 + 100 + i * 8, z0 + 100, 8] as const);
  const street: Ring = [
    [0, 80],
    [300, 80],
  ];
  const river = tile({
    areas: [[Area.water, rect(0, 98, 300, 60)]],
    roads: [[1, 0, 24, street, 0, [0, 0]]],
  });
  for (const whole of [true, false]) {
    const g = buildGround(river, column, row, whole, undefined, { dry });
    const kinds = Array.from({ length: g.areas.length / 4 }, (_, i) => g.areas[i * 4 + 3]! & 0xff);
    // Painted last, over the water, ten quads.
    expect(kinds).toEqual([
      Area.water,
      Area.water,
      ...Array.from({ length: 20 }, () => Area.paved),
    ]);
    const all = shores(g.shores);
    expect(all.some((s) => inWay((s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2))).toBe(
      false,
    );
    expect(all.some((s) => s.from[1] === 108 && s.to[1] === 108)).toBe(true);
  }
  // On a street beside the water, and where a bridge interrupts it, nothing changes; beside the street there is pavement, too.
  const moved = (by: number) => dry.map(([x, z, r]) => [x, z + by, r] as const);
  expect(
    buildGround(river, column, row, true, undefined, { dry: moved(-60) }).areas.length / 4,
  ).toBe(22);
  for (const way of [moved(-20), [dry[0]!, dry[10]!]])
    expect(buildGround(river, column, row, true, undefined, { dry: way }).areas).toHaveLength(8);
});

describe("free places of a town", () => {
  it("take the posts of raised roads only where they would stand in them", () => {
    const [column, row] = [20, 20];
    const [x0, z0] = cornerOf(column, row);
    const road: Ring = [
      [100, 100],
      [400, 100],
    ];
    const { decks } = buildGround(
      tile({ roads: [[1, 1, 8, road, 0, [100, 100]]] }),
      column,
      row,
      true,
      undefined,
      { free: [[x0 + 250, z0 + 100, 8]] },
    );
    const hanging: number[] = [];
    for (let at = 0; at < decks.length; at += 6)
      if ((decks[at + 4]! >>> 16) & StreetFlag.hangs) hanging.push((decks[at]! & 0xffff) / 8);
    expect(decks.length / 6).toBeGreaterThan(5);
    expect(hanging.length).toBeGreaterThan(0);
    expect(hanging.length).toBeLessThan(4);
    expect(hanging.every((x) => x > 190 && x < 270)).toBe(true);
  });
  it("take them from a road that reaches far over the tile's edge", () => {
    const [column, row] = [20, 20];
    const [x0, z0] = cornerOf(column, row);
    const road: Ring = [
      [900, 100],
      [1300, 100],
    ];
    const { decks } = buildGround(
      tile({ roads: [[1, 1, 8, road, 0, [100, 100]]] }),
      column,
      row,
      true,
      undefined,
      { free: [[x0 + 1250, z0 + 100, 8]] },
    );
    const hanging = Array.from({ length: decks.length / 6 }, (_, i) => decks[i * 6 + 4]! >>> 16);
    expect(hanging.filter((flags) => flags & StreetFlag.hangs).length).toBeGreaterThan(0);
  });
});
