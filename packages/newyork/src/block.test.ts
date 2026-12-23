import { readFile } from "node:fs/promises";
import type { CityBlockDesc, CityPiece } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock, RANGES, WHOLE } from "./block";
import { cornerOf, HALF, readTile, type Tile, TILE, unpack } from "./tile";

const column = Math.floor((-1321 + HALF) / TILE);
const row = Math.floor((-2048 + HALF) / TILE);
const empire = readTile(
  await unpack(
    new Uint8Array(await readFile(new URL(`../data/tiles/${column}_${row}.bin`, import.meta.url))),
  ),
);

const pair = (v: number) => [(v << 16) >> 16, v >> 16] as const;
const block = (level: 0 | 1 | 2 | 3) => buildBlock(empire, column, row, level)!;
const isSimple = (b: CityBlockDesc, p: CityPiece) => p.to > WHOLE || b.pieces.length === 0;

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
const MARKED = new Set([1]);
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
        const wall = p.kind === "walls";
        expect(p.count).toBeGreaterThan(0);
        expect(p.count).toBeLessThanOrEqual(wall ? 64 : 128);
        expect(p.buildings).toBe(0);
        expect(p.first + p.count * (wall ? 3 : 4)).toBeLessThanOrEqual(b.data.length);
        for (let i = 0; i < p.count; i++) {
          const at = p.first + i * (wall ? 3 : 4);
          const building = b.data[at + (wall ? 2 : 3)]! & 0xffff;
          const [low, high] = pair(b.data[building * 4]!);
          expect(p.box[4]).toBeGreaterThanOrEqual(high / 10);
          if (wall) expect(p.box[1]).toBeLessThanOrEqual(low / 10);
          for (let k = 0; k < (wall ? 2 : 3); k++) {
            const [x, z] = pair(b.data[at + k]!);
            expect(origin[0] + x / 8).toBeGreaterThanOrEqual(p.box[0]);
            expect(origin[0] + x / 8).toBeLessThanOrEqual(p.box[3]);
            expect(origin[1] + z / 8).toBeGreaterThanOrEqual(p.box[2]);
            expect(origin[1] + z / 8).toBeLessThanOrEqual(p.box[5]);
          }
        }
        expect(p.box[0]).toBeGreaterThanOrEqual(b.min[0]);
        expect(p.box[4]).toBeLessThanOrEqual(b.max[1]);
        if (p.from === 0 && p.to === WHOLE) expect(level).toBe(0);
        else {
          expect(p.from).toBe(level === 0 ? WHOLE : 0);
          expect(RANGES).toContain(p.to);
        }
      }
    }
  });

  it("holds both shapes of the same buildings, the simple one with far fewer walls", () => {
    const b = block(0);
    const whole = walls(b, (q) => !isSimple(b, q));
    const simple = walls(b, (q) => isSimple(b, q));
    const owners = (w: typeof whole) => new Set(w.map((v) => v.building));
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
    const whole = walls(b, (q) => !isSimple(b, q));
    const party = whole.filter((w) => w.bits & 1);
    expect(party.map((w) => [w.building, w.a[0], w.b[0]])).toEqual([[0, 48, 48]]);
    // The road runs 10 m north.
    const shops = whole.filter((w) => w.bits & 2);
    expect(shops.every((w) => !(w.bits & 1))).toBe(true);
    expect(shops.some((w) => w.a[1] === 0 && w.b[1] === 0)).toBe(true);
    expect(walls(b, (q) => isSimple(b, q)).some((w) => w.bits & 2)).toBe(false);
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
