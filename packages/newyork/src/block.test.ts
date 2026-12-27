import { readFile } from "node:fs/promises";
import { type CityBlockDesc, type CityPiece, CityThing, CityWall } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock, RANGES, WHOLE } from "./block";
import { cornerOf, HALF, OPEN, readTile, type Tile, TILE, unpack } from "./tile";

const column = Math.floor((-1321 + HALF) / TILE);
const row = Math.floor((-2048 + HALF) / TILE);
const empire = readTile(
  await unpack(
    new Uint8Array(await readFile(new URL(`../data/tiles/${column}_${row}.bin`, import.meta.url))),
  ),
);

const pair = (v: number) => [(v << 16) >> 16, v >> 16] as const;
const block = (level: 0 | 1 | 2 | 3) => buildBlock(empire, column, row, level)!;
/** The simple shapes are those seen to the far ranges. */
const isSimple = (_: CityBlockDesc, p: CityPiece) => (RANGES as readonly number[]).includes(p.to);
const kindOf = (b: CityBlockDesc, building: number) => b.data[building * 4 + 1]! & 0x7f;
const shapeOf = (b: CityBlockDesc, building: number) => (b.data[building * 4 + 1]! >>> 8) & 0xff;
const roofOf = (b: CityBlockDesc, building: number) => b.data[building * 4 + 3]! & 1023;
/** Triangles of the pieces picked: corners with their height within the roof, and the building. */
function triangles(b: CityBlockDesc, pick: (p: CityPiece) => boolean = () => true) {
  return b.pieces
    .filter((p) => p.kind === "roofs" && pick(p))
    .flatMap((p) =>
      Array.from({ length: p.count }, (_, i) => {
        const at = p.first + i * 4;
        const owner = b.data[at + 3]!;
        return {
          corners: [0, 1, 2].map(
            (k) => [...pair(b.data[at + k]!), (owner >>> (16 + k * 5)) & 31] as const,
          ),
          building: owner & 0xffff,
        };
      }),
    );
}

/** Of every wall of the pieces picked: its ends, building and bits. */
function walls(b: CityBlockDesc, pick: (p: CityPiece) => boolean = () => true) {
  return b.pieces
    .filter((p) => p.kind === "walls" && pick(p))
    .flatMap((p) =>
      Array.from({ length: p.count }, (_, i) => {
        const [from, to, owner] = b.data.subarray(p.first + i * 3, p.first + i * 3 + 3);
        return { a: pair(from!), b: pair(to!), building: owner! & 0xffff, bits: owner! >>> 27 };
      }),
    );
}

/** Rectangles of x0, z0, x1, z1 and height in metres, standing on flat ground at 10 m. */
function made(houses: number[][], extra: object = {}): Tile {
  const n = houses.length;
  const points = houses.flatMap(([x0, z0, x1, z1]) =>
    [x0!, z0!, x1!, z0!, x1!, z1!, x0!, z1!].map((v) => v * 8),
  );
  return {
    buildings: {
      rings: new Uint16Array(n).fill(1),
      sizes: new Uint16Array(n).fill(4),
      points: new Int16Array(points),
      top: new Uint16Array(houses.map((h) => h[4]! * 10)),
      base: new Uint16Array(n),
      ground: new Int16Array(n).fill(100),
      kind: new Uint8Array(n).fill(1),
      roof: new Uint8Array(n),
      roofHeight: new Uint16Array(n),
      mark: new Uint8Array(n),
      colour: new Uint16Array(n),
      roofColour: new Uint16Array(n),
      material: new Uint8Array(n),
      roofTurn: new Uint8Array(n),
      floors: new Uint8Array(n),
      ...extra,
    },
    roads: {
      sizes: new Uint16Array([2]),
      points: new Int16Array([0, -80, 800, -80]),
      kind: new Uint8Array([4]),
      level: new Uint8Array(1),
      width: new Uint8Array(1),
      way: new Uint8Array(1),
      height: new Int16Array(2),
      bridge: new Uint8Array(1),
    },
    areas: {
      rings: new Uint16Array(0),
      sizes: new Uint16Array(0),
      points: new Int16Array(0),
      kind: new Uint8Array(0),
    },
    trees: new Int16Array(0),
  };
}
const gabled = (roofHeight: number) =>
  buildBlock(
    made([HOUSES[0]!], { roof: new Uint8Array([1]), roofHeight: new Uint16Array([roofHeight]) }),
    0,
    0,
    0,
  )!;
const MARKED = new Set([1]);
/** How many blank walls a house has that a lower one of `low` metres touches. */
const blank = (low: number, open: boolean) => {
  const edges = new Uint8Array(8);
  if (open) edges.fill(OPEN);
  // The first house reaches from 0 to 6 m, a lower one touches it in the east.
  const tile = made(
    [
      [0, 0, 6, 10, 20],
      [6, 0, 12, 10, low],
    ],
    {
      kind: new Uint8Array([80, 80]),
      edges,
    },
  );
  const whole = walls(buildBlock(tile, 0, 0, 0)!, (q) => q.to === WHOLE);
  return whole.filter((w) => w.bits & 1).length;
};

const HOUSES = [
  [0, 0, 6, 10, 9],
  [6, 0, 12, 10, 9],
  [12, 0, 18, 10, 9],
];

describe("a block of the city", () => {
  it("has roofs that face up and walls that face out", () => {
    const b = block(0);
    let down = 0;
    for (const p of b.pieces.filter((piece) => piece.kind === "roofs")) {
      for (let i = 0; i < p.count; i++) {
        const [u, v, w] = [0, 1, 2].map((k) => pair(b.data[p.first + i * 4 + k]!));
        const turn = (v![0] - u![0]) * (w![1] - u![1]) - (v![1] - u![1]) * (w![0] - u![0]);
        if (turn > 0) down++;
      }
    }
    expect(down).toBe(0);
    // A lone house with nothing hidden: its area by its walls comes out positive.
    const one = buildBlock(made([HOUSES[0]!]), 0, 0, 1)!;
    const area = walls(one).reduce((s, w) => s + w.a[0] * w.b[1] - w.b[0] * w.a[1], 0);
    expect(area).toBe(2 * 48 * 80);
  });

  it("has pieces within their limits and inside their boxes", () => {
    for (const level of [0, 1, 2, 3] as const) {
      const b = block(level);
      const origin = cornerOf(column, row);
      for (const p of b.pieces) {
        const wall = p.kind !== "roofs";
        expect(p.count).toBeGreaterThan(0);
        expect(p.count).toBeLessThanOrEqual({ walls: 64, roofs: 128, parapets: 32 }[p.kind]);
        expect(p.buildings).toBe(0);
        expect(p.first + p.count * (wall ? 3 : 4)).toBeLessThanOrEqual(b.data.length);
        const things = new Set<boolean>();
        // Counted, with one expect per piece: one per corner takes most of a minute on a busy machine.
        const wrong = { top: 0, foot: 0, roof: 0, corner: 0 };
        for (let i = 0; i < p.count; i++) {
          const at = p.first + i * (wall ? 3 : 4);
          const building = b.data[at + (wall ? 2 : 3)]! & 0xffff;
          const [low, high] = pair(b.data[building * 4]!);
          things.add(kindOf(b, building) >= CityThing.bulkhead);
          const over = p.raised || p.kind === "parapets" ? 1.5 : 0;
          if (!(p.box[4] >= high / 10 + over)) wrong.top++;
          if (wall && !(p.box[1] <= low / 10)) wrong.foot++;
          if (p.kind === "parapets" && roofOf(b, building) !== 0) wrong.roof++;
          for (let k = 0; k < (wall ? 2 : 3); k++) {
            const corner = pair(b.data[at + k]!);
            const x = origin[0] + corner[0] / 8;
            const z = origin[1] + corner[1] / 8;
            if (!(x >= p.box[0] && x <= p.box[3] && z >= p.box[2] && z <= p.box[5])) wrong.corner++;
          }
        }
        expect(wrong).toEqual({ top: 0, foot: 0, roof: 0, corner: 0 });
        expect(p.box[0]).toBeGreaterThanOrEqual(b.min[0]);
        expect(p.box[4]).toBeLessThanOrEqual(b.max[1]);
        expect(things.size).toBe(1);
        const [thing] = things;
        expect(Boolean(p.raised)).toBe(p.kind === "walls" && p.to === WHOLE && !thing);
        if (p.kind === "parapets") expect([level, p.from, p.to]).toEqual([0, 0, 900]);
        else if (thing) expect([level, p.from, [700, 1800].includes(p.to)]).toEqual([0, 0, true]);
        else if (p.from === 0 && p.to === WHOLE) expect(level).toBe(0);
        else {
          expect(p.from).toBe(level === 0 ? WHOLE : 0);
          expect(RANGES).toContain(p.to);
        }
      }
    }
  });

  it("puts things on roofs only near by, and the same ones every time", () => {
    const b = block(0);
    const things = new Set(
      walls(b)
        .map((w) => w.building)
        .filter((v) => kindOf(b, v) >= CityThing.bulkhead),
    );
    const kinds = new Set([...things].map((t) => kindOf(b, t)));
    for (const kind of ["bulkhead", "tank", "unit", "iron"] as const)
      expect(kinds).toContain(CityThing[kind]);
    for (const t of things) expect(b.data[t * 4 + 1]! & 0x80).toBe(0);
    const farther = block(1);
    expect(walls(farther).some((w) => kindOf(farther, w.building) > 8)).toBe(false);
    const again = block(0);
    expect(again.pieces).toEqual(b.pieces);
    expect(Buffer.from(again.data.buffer).equals(Buffer.from(b.data.buffer))).toBe(true);
  });

  it("pitches a roof: lower walls, gables, and a lid far away when it is small", () => {
    const small = gabled(30);
    expect([shapeOf(small, 0), roofOf(small, 0)]).toEqual([1, 30]);
    const near = triangles(small, (p) => p.to === WHOLE);
    // Two halves of the roof and a gable at both ends.
    expect(near.filter((t) => t.corners.some((c) => c[2] === 31)).length).toBeGreaterThanOrEqual(6);
    for (const t of triangles(small, (p) => isSimple(small, p)))
      expect(t.corners.map((c) => c[2])).toEqual([16, 16, 16]);
    expect(walls(small, (p) => isSimple(small, p)).every((w) => w.bits & CityWall.half)).toBe(true);
    expect(walls(small, (p) => p.to === WHOLE).some((w) => w.bits & CityWall.half)).toBe(false);
    expect(small.pieces.some((p) => p.kind === "parapets")).toBe(false);
    const high = gabled(50);
    expect(walls(high).some((w) => w.bits & CityWall.half)).toBe(false);
    expect(
      triangles(high, (p) => isSimple(high, p)).some((t) => t.corners.some((c) => c[2] === 31)),
    ).toBe(true);
  });

  it("holds both shapes of the same buildings, the simple one with far fewer walls", () => {
    const b = block(0);
    const whole = walls(b, (q) => q.to === WHOLE);
    const simple = walls(b, (q) => isSimple(b, q));
    const owners = (w: typeof whole) =>
      new Set(w.map((v) => v.building).filter((v) => kindOf(b, v) < CityThing.bulkhead));
    // A wall or two can be hidden in one shape only, and a small building lose all of them.
    const a = owners(whole);
    const s = owners(simple);
    expect([...a].filter((v) => !s.has(v)).length).toBeLessThan(a.size * 0.02);
    expect([...s].filter((v) => !a.has(v)).length).toBeLessThan(a.size * 0.02);
    expect(simple.length).toBeLessThan(whole.length * 0.85);
  });

  it("leaves out the walls between equal row houses", () => {
    const b = buildBlock(made(HOUSES), 0, 0, 1)!;
    expect(b.data.length).toBeGreaterThan(0);
    expect(walls(b)).toHaveLength(8);
    expect(walls(b).some((w) => w.bits & 1)).toBe(false);
  });

  it("marks walls against a lower neighbour and walls on a shop street", () => {
    const b = buildBlock(made([[0, 0, 6, 10, 20], HOUSES[1]!]), 0, 0, 0)!;
    const whole = walls(b, (q) => q.to === WHOLE);
    const party = whole.filter((w) => w.bits & 1);
    expect(party.map((w) => [w.building, w.a[0], w.b[0]])).toEqual([[0, 48, 48]]);
    // The road runs 10 m north.
    const shops = whole.filter((w) => w.bits & 2);
    expect(shops.every((w) => !(w.bits & 1))).toBe(true);
    expect(shops.some((w) => w.a[1] === 0 && w.b[1] === 0)).toBe(true);
    expect(walls(b, (q) => isSimple(b, q)).some((w) => w.bits & 2)).toBe(false);
  });

  it("gives a house with a front of its own windows over a lean-to and where it looks at a street", () => {
    expect(blank(14, false)).toBe(1);
    expect(blank(5, false)).toBe(0);
    expect(blank(14, true)).toBe(0);
  });

  it("does not draw a marked building, which still hides its neighbours' walls", () => {
    const tile = made(HOUSES, {
      mark: new Uint8Array([0, 1, 0]),
      floors: new Uint8Array([3, 3, 3]),
    });
    const b = buildBlock(tile, 0, 0, 1, MARKED)!;
    expect(new Set(walls(b).map((w) => w.building))).toEqual(new Set([0, 2]));
    expect(walls(b)).toHaveLength(6);
    expect(b.data[3]! >>> 24).toBe(3);
    expect(
      buildBlock(made(HOUSES, { mark: new Uint8Array([1, 1, 1]) }), 0, 0, 0, MARKED),
    ).toBeNull();
  });

  it("holds only tall buildings far away", () => {
    const b = block(3);
    for (const w of walls(b)) expect(empire.buildings.top[w.building]).toBeGreaterThanOrEqual(320);
    expect(walls(b).length).toBeLessThan(walls(block(1)).length * 0.7);
    expect(buildBlock(made(HOUSES), 0, 0, 2)).toBeNull();
    expect(buildBlock(made(HOUSES), 0, 0, 3)).toBeNull();
  });
});
