import { describe, expect, it } from "vite-plus/test";
import { BatchFlag, batchFlags, createArena, STATIC_BIT, writePieces } from "./geometry";

describe("arena", () => {
  it("hands out consecutive ranges", () => {
    const arena = createArena(8);
    expect([arena.alloc(3), arena.alloc(5)]).toEqual([0, 3]);
    expect([arena.used, arena.capacity]).toEqual([8, 8]);
  });

  it("doubles until the request fits", () => {
    const arena = createArena(8);
    arena.alloc(6);
    expect(arena.alloc(40)).toBe(6);
    expect(arena.capacity).toBe(64);
  });

  it("a large one grows in steps instead of doubling", () => {
    const arena = createArena(1 << 24);
    arena.alloc((1 << 24) + 1);
    expect(arena.capacity).toBe((1 << 24) + (1 << 22));
  });

  it("allows empty ranges", () => {
    const arena = createArena(4);
    expect([arena.alloc(0), arena.used, arena.capacity]).toEqual([0, 0, 4]);
  });
});

const source = (over: Partial<Parameters<typeof writePieces>[0][number]> = {}) => ({
  clusterAt: 100,
  clusterCount: 2,
  transformAt: 10,
  instances: new Uint32Array([0, 3]),
  material: 5,
  isStatic: false,
  ...over,
});

describe("pieces", () => {
  it("pairs every cluster with every instance", () => {
    const { data, count } = writePieces([source()], new Uint32Array(0));
    expect(count).toBe(4);
    expect(Array.from(data.subarray(0, 16))).toEqual([
      100, 10, 5, 0, 112, 10, 5, 0, 100, 13, 5, 0, 112, 13, 5, 0,
    ]);
  });

  it("numbers batches, marks static ones and skips empty meshes", () => {
    const { data, count } = writePieces(
      [source({ clusterCount: 0 }), source({ clusterCount: 1, isStatic: true })],
      new Uint32Array(64),
    );
    expect(count).toBe(2);
    expect([data[2], data[3]]).toEqual([(5 | STATIC_BIT) >>> 0, 1]);
  });

  it("reuses an array that is large enough", () => {
    const out = new Uint32Array(64);
    expect(writePieces([source()], out).data).toBe(out);
    expect(writePieces([], out).count).toBe(0);
  });
});

describe("batch flags", () => {
  it("separates opaque from transparent", () => {
    const { visible, opaque, transparent, castsShadow } = BatchFlag;
    expect(batchFlags(true, 1, true, false)).toBe(visible | opaque | castsShadow);
    expect(batchFlags(true, 0.5, false, false)).toBe(visible | transparent);
    expect(batchFlags(false, 1, false, true)).toBe(opaque | BatchFlag.static);
    // The room sits above the flags, plus one: 0 is no room.
    expect(batchFlags(true, 1, false, false, 31)).toBe((32 << 8) | visible | opaque);
  });
});
