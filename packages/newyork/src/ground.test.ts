import { readFile } from "node:fs/promises";
import { Field, STREET_CELLS, STREET_TOPS, StreetFlag } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildGround, onManhattan } from "./ground";
import { Area, readTile, type Tile, unpack } from "./tile";

type Ring = [number, number][];
interface Made {
  areas?: [number, ...Ring[]][];
  /** kind, level, width in metres, points. */
  roads?: [number, number, number, Ring][];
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
    },
    buildings: {
      ...rings(buildings.map(([, , , , ...r]) => r)),
      top: new Uint16Array(buildings.map((b) => b[0] * 10)),
      base: new Uint16Array(buildings.map((b) => b[1] * 10)),
      ground: new Int16Array(buildings.map((b) => b[2] * 10)),
      kind: new Uint8Array(buildings.map((b) => b[3])),
      roof: new Uint8Array(buildings.length),
      roofHeight: new Uint16Array(buildings.length),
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
      heights: [(w[5]! & 0xffff) / 10, (w[5]! >>> 16) / 10],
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

describe("roads", () => {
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

  it("are wide and mostly one-way on Manhattan", () => {
    const many: Made["roads"] = Array.from({ length: 80 }, (_, i) => [
      i % 2 ? 6 : 3,
      0,
      14,
      [
        [0, i * 10],
        [50, i * 10],
      ],
    ]);
    const all = pieces(buildGround(tile({ roads: many }), ...MIDTOWN, true).roads);
    for (const p of all) {
      expect(p.flags & StreetFlag.manhattan).toBeTruthy();
      expect(p.width).toBe(p.kind === 3 ? 18 : 10);
    }
    const one = all.filter((p) => p.flags & StreetFlag.oneWay).length;
    expect(one).toBeGreaterThan(55);
    expect(one).toBeLessThan(80);
    const off = pieces(buildGround(tile({ roads: many }), ...JERSEY, true).roads);
    for (const p of off) expect(p.width).toBe(14);
    expect(off.filter((p) => p.kind === 3 && p.flags & StreetFlag.oneWay)).toEqual([]);
    const some = off.filter((p) => p.flags & StreetFlag.oneWay).length;
    expect(some).toBeGreaterThan(10);
    expect(some).toBeLessThan(30);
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

  it("are car parks only off Manhattan", () => {
    const park: Made["areas"] = [[Area.paved, rect(0, 0, 60, 45)]];
    expect(fields(park).map((f) => f.kind)).toEqual([Field.parking]);
    expect(fields(park, MIDTOWN)).toEqual([]);
  });
});

describe("walls and tops", () => {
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
  it("rise from the roads they leave", () => {
    const g = buildGround(
      tile({
        roads: [
          [
            6,
            0,
            9,
            [
              [0, 0],
              [0, 100],
            ],
          ],
          [
            1,
            1,
            15,
            [
              [0, 100],
              [300, 100],
            ],
          ],
        ],
      }),
      ...JERSEY,
      true,
    );
    const all = pieces(g.decks).toSorted((a, b) => a.along - b.along);
    expect(all.length).toBe(10);
    expect(all[0]!.heights[0]).toBe(0);
    expect(all[0]!.heights[1]).toBeCloseTo(0.07 * 30, 1);
    expect(all.at(-1)!.heights[1]).toBe(6);
    expect(all[0]!.length).toBe(300);
    expect(all[0]!.flags & StreetFlag.oneWay).toBeTruthy();
  });

  it("leave long bridges over water to their models", () => {
    const g = buildGround(
      tile({
        areas: [[Area.water, rect(100, 0, 200, 200)]],
        roads: [
          [
            1,
            1,
            15,
            [
              [50, 100],
              [350, 100],
            ],
          ],
        ],
      }),
      ...JERSEY,
      true,
    );
    expect(g.decks.length).toBe(0);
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
        const start = performance.now();
        g = buildGround(read, column, row, true);
        ms = Math.min(ms, performance.now() - start);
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
