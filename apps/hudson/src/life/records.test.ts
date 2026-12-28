import { Area, cornerOf, COVER_SIDE, LAND_SIDE, readLand, readTile, UNIT } from "@vektor/newyork";
import type { Land, Tile } from "@vektor/newyork";
import { describe, expect, it } from "vite-plus/test";
import { groundAt, inCentralPark, trafficOf, treesOf } from "./records";
import type { Records } from "./records";
import { KARLSRUHE } from "./karlsruhe";
import { Lane, Thing } from "./table";

// The app has no Node types: a specifier that is not a literal leaves these untyped.
const { readFileSync } = await import("node:fs" as string);
const { gunzipSync } = await import("node:zlib" as string);

function land(height = 10, cover: number = Area.town): Land {
  return {
    heights: new Float32Array(LAND_SIDE * LAND_SIDE).fill(height),
    cover: new Uint8Array(COVER_SIDE * COVER_SIDE).fill(cover),
  };
}

interface Road {
  kind: number;
  /** x, z pairs in metres from the tile's corner. */
  points: number[];
  width: number;
  level?: number;
  way?: number;
}
interface Patch {
  kind: number;
  ring: number[];
}

const fixed = (v: number[]) => Int16Array.from(v, (n) => n * UNIT);
const rail = (level: number) => tile([east({ kind: 10, width: 4, level })]);
const walkers = (kind: number, column: number, row: number) =>
  read(trafficOf(tile([east({ kind, width: 3 })]), column, row, land(), false)).filter(
    (r) => r.id === Lane.walk && r.motion === 0,
  ).length;
const square = (kind: number): Patch => ({ kind, ring: [0, 0, 512, 0, 512, 512, 0, 512] });
const count = (kind: number) => read(treesOf(tile([], [square(kind)]), 0, 0, land()));
const load = (name: string) =>
  new Uint8Array(
    gunzipSync(readFileSync(new URL(`../../../../packages/newyork/data/${name}`, import.meta.url))),
  );

function tile(roads: Road[] = [], areas: Patch[] = [], trees: number[] = []): Tile {
  return {
    buildings: {} as Tile["buildings"],
    roads: {
      sizes: Uint16Array.from(roads, (r) => r.points.length / 2),
      points: fixed(roads.flatMap((r) => r.points)),
      kind: Uint8Array.from(roads, (r) => r.kind),
      level: Uint8Array.from(roads, (r) => r.level ?? 0),
      width: Uint8Array.from(roads, (r) => r.width * 4),
      way: Uint8Array.from(roads, (r) => r.way ?? 0),
      height: new Int16Array(roads.reduce((n, r) => n + r.points.length / 2, 0)),
      bridge: new Uint8Array(roads.length),
    },
    areas: {
      rings: Uint16Array.from(areas, () => 1),
      sizes: Uint16Array.from(areas, (a) => a.ring.length / 2),
      points: fixed(areas.flatMap((a) => a.ring)),
      kind: Uint8Array.from(areas, (a) => a.kind),
    },
    trees: fixed(trees),
  };
}

function read(records: Records) {
  const { data } = records;
  const bits = new Uint32Array(data.buffer);
  return Array.from({ length: data.length / 8 }, (_, i) => {
    const at = i * 8;
    const meta = bits[at + 7]!;
    return {
      from: [data[at]!, data[at + 1]!, data[at + 2]!] as const,
      s: data[at + 3]!,
      to: [data[at + 4]!, data[at + 5]!, data[at + 6]!] as const,
      place: meta & 0xffff,
      id: (meta >>> 16) & 0xff,
      motion: meta >>> 24,
    };
  });
}

function enclosed({ data, min, max }: Records, margin = 30) {
  for (let at = 0; at < data.length; at += 8) {
    const points = data[at + 7] !== undefined && new Uint32Array(data.buffer)[at + 7]! >>> 24;
    for (const offset of points === 0 ? [0, 4] : [0]) {
      for (let axis = 0; axis < 3; axis++) {
        const v = data[at + offset + axis]!;
        const room = axis === 1 ? 0 : margin - 0.01;
        expect(v).toBeGreaterThanOrEqual(min[axis]! + room);
        expect(v).toBeLessThanOrEqual(max[axis]! - room);
      }
    }
  }
}

const [ox, oz] = cornerOf(0, 0);
/** A straight road east, 100 m long, at z = 500. */
const east = (over: Partial<Road> = {}): Road => ({
  kind: 6,
  points: [100, 500, 200, 500],
  width: 9,
  ...over,
});

describe("groundAt", () => {
  it("is the height, at least 0.5, and 0 over water", () => {
    expect(groundAt(land(12), 0, 0)).toBeCloseTo(12);
    expect(groundAt(land(-3), 0, 0)).toBe(0.5);
    expect(groundAt(land(1, Area.water), 0, 0)).toBe(0);
    // A pond in the hills.
    expect(groundAt(land(12, Area.water), 0, 0)).toBe(12);
  });
  it("interpolates between the coarse heights", () => {
    const l = land(0);
    for (let j = 0; j < LAND_SIDE; j++) l.heights[j * LAND_SIDE + 1] = 40;
    expect(groundAt(l, -20480 + 20, 0 - 20480)).toBeCloseTo(20);
  });
});

describe("trafficOf", () => {
  it("is empty without roads", () => {
    expect(trafficOf(tile(), 0, 0, land(), false).data.length).toBe(0);
  });
  it("keeps to the right, both ways", () => {
    const made = trafficOf(tile([east()]), 0, 0, land(), true);
    expect(made.data.length).toBe(0); // streets are not major
    const lanes = read(trafficOf(tile([east({ kind: 3 })]), 0, 0, land(), true));
    expect(lanes.every((r) => r.motion === 0 && r.id === Lane.avenue)).toBe(true);
    const there = lanes.find((r) => r.to[0] > r.from[0])!;
    const back = lanes.find((r) => r.to[0] < r.from[0])!;
    expect(there.from[2]).toBeCloseTo(oz + 501.6, 2);
    expect(back.from[2]).toBeCloseTo(oz + 498.4, 2);
    expect(there.from[0]).toBeCloseTo(ox + 100, 2);
    expect(there.from[1]).toBeCloseTo(10.1, 2);
    expect(there.s).toBeCloseTo(ox + 100, 1);
    expect(back.s).toBeCloseTo(-(ox + 200), 1);
    // ceil((100 + 0.85 * 90 / PI) / 14) places each way
    expect(lanes.map((r) => r.place)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });
  it("uses the whole width of a one-way road, in its direction", () => {
    const one = read(trafficOf(tile([east({ kind: 3, width: 14, way: 2 })]), 0, 0, land(), true));
    expect(one.every((r) => r.to[0] < r.from[0])).toBe(true);
    const offsets = [...new Set(one.map((r) => Math.round((r.from[2] - oz - 500) * 10) / 10))];
    expect(offsets.toSorted((a, b) => a - b)).toEqual([-3.2, 0, 3.2]);
    const s = [...new Set(one.map((r) => Math.round(r.s + (ox + 200))))];
    expect(s.toSorted((a, b) => a - b)).toEqual([0, 37, 74]);
  });
  it("continues s along a polyline", () => {
    const bent = tile([east({ kind: 1, way: 1, points: [100, 500, 200, 500, 200, 600] })]);
    const lanes = read(trafficOf(bent, 0, 0, land(), true));
    const second = lanes.find((r) => r.to[2] - r.from[2] > 50)!;
    expect(second.s).toBeCloseTo(ox + 200, 1);
  });
  it("drives at the map's height on bridges", () => {
    const up = tile([east({ kind: 3, width: 6, level: 1, way: 1 })]);
    up.roads.height.set([400, 420]);
    const [first] = read(trafficOf(up, 0, 0, land(), true));
    expect(first!.from[1]).toBeCloseTo(40.1, 2);
    expect(first!.to[1]).toBeCloseTo(42.1, 2);
  });
  it("puts trains only on elevated rail, and lifts bridges", () => {
    expect(trafficOf(rail(0), 0, 0, land(), true).data.length).toBe(0);
    const up = read(trafficOf(rail(2), 0, 0, land(), true));
    expect(up[0]!.id).toBe(Lane.train);
    expect(up[0]!.from[1]).toBeCloseTo(24);
    const over = read(trafficOf(rail(1), 0, 0, land(0, Area.water), true));
    expect(over[0]!.from[1]).toBeCloseTo(12);
  });
  it("parks cars at the kerb of near streets", () => {
    const street = tile([east({ points: [0, 500, 1000, 500] })]);
    const parked = read(trafficOf(street, 0, 0, land(), false)).filter((r) => r.motion === 1);
    expect(parked.every((r) => r.id === Thing.parked && r.to[1] === 1)).toBe(true);
    // 2 sides, every 6 m, about 55%
    expect(parked.length).toBeGreaterThan(140);
    expect(parked.length).toBeLessThan(220);
    for (const car of parked) {
      expect(Math.abs(car.from[2] - oz - 500)).toBeCloseTo(3.4, 2);
      expect(car.from[0] - ox).toBeGreaterThanOrEqual(7.9);
      expect(car.from[0] - ox).toBeLessThanOrEqual(992.1);
    }
    expect(trafficOf(street, 0, 0, land(), true).data.length).toBe(0);
  });
  it("walks only around Times Square, or on pedestrian streets", () => {
    expect(walkers(9, 0, 0)).toBe(0);
    expect(walkers(8, 0, 0)).toBeGreaterThan(0);
    expect(walkers(9, 19, 17)).toBeGreaterThan(0);
  });
});

describe("treesOf", () => {
  it("keeps the mapped trees", () => {
    const trees = read(treesOf(tile([], [], [10, 20, 30, 40]), 0, 0, land()));
    expect(trees.map((t) => [t.from[0] - ox, t.from[2] - oz])).toEqual([
      [10, 20],
      [30, 40],
    ]);
    for (const t of trees) {
      expect(t.motion).toBe(1);
      expect(t.id).toBe(Thing.tree);
      expect(t.s).toBeGreaterThanOrEqual(0);
      expect(t.s).toBeLessThan(1);
      expect(t.to[1]).toBeGreaterThanOrEqual(0.7);
      expect(t.to[1]).toBeLessThanOrEqual(1.35);
    }
  });
  it("fills woods more than lawns, some with conifers, and no marsh", () => {
    const wood = count(Area.wood);
    expect(wood.length).toBeGreaterThan(1500);
    expect(wood.length).toBeGreaterThan(count(Area.grass).length * 2); // parks have groves too
    expect(count(Area.grass).length).toBeGreaterThan(100);
    expect(count(Area.cemetery).length).toBeGreaterThan(400);
    expect(count(Area.marsh).length).toBe(0);
    const conifers = wood.filter((t) => t.id === Thing.conifer).length / wood.length;
    expect(conifers).toBeGreaterThan(0.07);
    expect(conifers).toBeLessThan(0.17);
  });
  it("keeps off water painted later and off roads", () => {
    const made = read(
      treesOf(
        tile(
          [east({ points: [0, 100, 512, 100] })],
          [square(Area.wood), { kind: Area.water, ring: [0, 200, 512, 200, 512, 300, 0, 300] }],
        ),
        0,
        0,
        land(),
      ),
    );
    for (const t of made) {
      const z = t.from[2] - oz;
      expect(z > 201 && z < 299).toBe(false);
    }
    // only street trees stand by the road, beyond its kerb
    for (const t of made) expect(Math.abs(t.from[2] - oz - 100)).toBeGreaterThan(5);
  });
  it("makes a forest of Central Park, but for its meadows", () => {
    expect(inCentralPark(-700, -4300)).toBe(true); // by Columbus Circle
    expect(inCentralPark(300, -5700)).toBe(true);
    expect(inCentralPark(1500, -5000)).toBe(false); // the East Side
    // column 20, row 14 holds the Great Lawn
    const made = read(
      treesOf(readTile(load("tiles/20_14.bin")), 20, 14, readLand(load("land.bin"))),
    );
    const near = made.filter((t) => Math.hypot(t.from[0] - 295, t.from[2] + 5708) < 90);
    expect(near.filter((t) => t.id === Thing.tree).length).toBeLessThan(15);
    expect(made.length).toBeGreaterThan(6000);
  });
  it("lines residential streets outside Midtown, the same every time", () => {
    const street = tile([east({ points: [0, 500, 1000, 500] })]);
    const made = treesOf(street, 0, 0, land());
    expect(read(made).length).toBeGreaterThan(40);
    expect(read(made).length).toBeLessThan(90);
    expect(treesOf(street, 0, 0, land()).data).toEqual(made.data);
    const midtown = tile([east({ points: [0, 500, 500, 500] })]);
    expect(treesOf(midtown, 19, 17, land()).data.length).toBe(0);
  });
});

describe("real tiles", () => {
  const real = readLand(load("land.bin"));
  for (const [name, column, row] of [
    ["midtown", 19, 17],
    ["central park", 20, 14],
    ["20_19", 20, 19],
  ] as const) {
    it(`is sane at ${name}`, () => {
      const t = readTile(load(`tiles/${column}_${row}.bin`));
      const near = trafficOf(t, column, row, real, false);
      const far = trafficOf(t, column, row, real, true);
      const trees = treesOf(t, column, row, real);
      for (const made of [near, far, trees]) {
        expect(made.data.every((v, i) => i % 8 === 7 || Number.isFinite(v))).toBe(true);
        enclosed(made);
      }
      const all = read(near);
      const lanes = all.filter((r) => r.motion === 0);
      const km = lanes
        .filter((r) => r.place === 0)
        .reduce((n, r) => n + Math.hypot(r.to[0] - r.from[0], r.to[2] - r.from[2]) / 1000, 0);
      expect(km).toBeGreaterThan(5);
      expect(lanes.length / km).toBeLessThan(600);
      expect(far.data.length).toBeGreaterThan(0);
      expect(far.data.length).toBeLessThan(near.data.length);
      console.log(
        name,
        `lane records ${lanes.length} (${km.toFixed(1)} lane km), parked ${all.length - lanes.length},`,
        `far ${far.data.length / 8}, trees ${trees.data.length / 8}`,
      );
    });
  }
});
const trees = (column: number, row: number) =>
  treesOf(tile([], [square(Area.grass)]), column, row, land(), KARLSRUHE).data.length;
// The runway lies along the tile's other half.
expect(trees(5, 36)).toBeLessThan(trees(12, 36) * 0.6);

it("keeps the land around a runway free of trees", () => {
  expect(KARLSRUHE.open!(-14_590, 16_724)).toBe(true);
  expect(KARLSRUHE.open!(-13_590, 16_724)).toBe(false);
});
