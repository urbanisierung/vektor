import { Area } from "@vektor/newyork";
import { Building, COVER_SIDE, LaidRoad, Zone } from "@vektor/wayleave-wasm";
import { describe, expect, it } from "vite-plus/test";
import { growPatch, Kind, leafTints, PATCH, Thing } from "./trees_place";
import {
  birchTree,
  broadTree,
  crownFar,
  crownMid,
  firTree,
  ovalTree,
  poplarTree,
  TALL,
} from "./trees_shapes";

const flat = (kind: number) => ({
  cover: new Uint8Array(COVER_SIDE ** 2).fill(kind),
  height: () => 5,
});
const none = new Uint32Array(0);
const empty = new Float32Array(0);
/** Patch 8, 8 begins at the world's middle. */
const places = (data: Float32Array) =>
  Array.from({ length: data.length / 8 }, (_, i) => [data[i * 8]!, data[i * 8 + 2]!] as const);

/** A straight road along x at z. */
function road(kind: number, z: number): Uint32Array<ArrayBuffer> {
  const words = new Uint32Array(LaidRoad.words);
  const f = new Float32Array(words.buffer);
  words[LaidRoad.look] = kind;
  f.set([0, z, PATCH / 2, z, PATCH, z], LaidRoad.curveF);
  f[LaidRoad.lengthF] = PATCH;
  return words;
}

describe("trees", () => {
  it("fills a wood, the same every time, and nothing grows on water", () => {
    const wood = growPatch(8, 8, flat(Area.wood), none, none, empty, false);
    expect(wood.length / 8).toBeGreaterThan(2000);
    expect(growPatch(8, 8, flat(Area.wood), none, none, empty, false)).toEqual(wood);
    expect(growPatch(8, 8, flat(Area.wood), none, none, empty, true).length).toBeLessThan(
      wood.length,
    );
    expect(growPatch(8, 8, flat(Area.water), road(1, 200), none, empty, false).length).toBe(0);
  });

  it("keeps roads and lots free, and lines avenues", () => {
    const wood = places(growPatch(8, 8, flat(Area.wood), road(0, 200), none, empty, false));
    expect(wood.some(([, z]) => Math.abs(z - 200) < 7)).toBe(false);
    const buildings = new Uint32Array(Building.words);
    const f = new Float32Array(buildings.buffer);
    f.set([256, 5, 256, 0, 1], Building.xF);
    buildings[Building.size] = (4 | (4 << 8) | (Zone.shops << 24)) >>> 0;
    f[Building.builtF] = 1;
    const around = places(growPatch(8, 8, flat(Area.wood), none, buildings, empty, false));
    expect(around.some(([x, z]) => Math.abs(x - 256) < 16 && Math.abs(z - 256) < 16)).toBe(false);
    const avenue = places(growPatch(8, 8, flat(Area.town), road(1, 200), none, empty, false));
    expect(avenue.length).toBeGreaterThan(60);
    expect(avenue.every(([, z]) => Math.abs(Math.abs(z - 200) - 10.4) < 0.1)).toBe(true);
  });

  it("plants what the town asks for", () => {
    const given = Float32Array.of(100, 5, 120, 2, TALL, 0.5, 700, 5, 120, 0, TALL, 0.5);
    const data = growPatch(8, 8, flat(Area.town), none, none, given, false);
    expect(data.length).toBe(8);
    expect([data[0], data[2], data[5]]).toEqual([100, 120, 1]);
  });

  it("turns the leaves through the year", () => {
    const [spring, autumn] = [leafTints(30)[0]!, leafTints(195)[0]!];
    expect(spring[1]).toBeGreaterThan(spring[0]);
    expect(autumn[0]).toBeGreaterThan(autumn[1]);
    expect(leafTints(360)).toEqual(leafTints(0));
  });

  it("mixes the kinds", () => {
    const data = growPatch(8, 8, flat(Area.wood), none, none, empty, false);
    const bits = new Uint32Array(data.buffer);
    const kinds = new Set(places(data).map((_, i) => (bits[i * 8 + 7]! >>> 16) & 0xff));
    for (const k of [Thing.woodOak, Thing.woodLime, Thing.woodBirch, Thing.fillOak]) {
      expect(kinds).toContain(k);
    }
    expect(leafTints(195, Kind.birch)).not.toEqual(leafTints(195, Kind.oak));
  });

  it("keeps the shapes cheap and on the ground", () => {
    for (const make of [broadTree, ovalTree, birchTree]) {
      expect(make(1, true).indices.length / 3).toBeLessThanOrEqual(900);
    }
    const most: [ReturnType<typeof broadTree>, number][] = [
      [broadTree(1), 560],
      [ovalTree(1), 560],
      [birchTree(1), 560],
      [poplarTree(1), 160],
      [firTree(1), 80],
      [crownMid(1), 90],
      [crownFar(1), 14],
    ];
    for (const [shape, triangles] of most) {
      expect(shape.indices.length / 3).toBeLessThanOrEqual(triangles);
      const high = shape.vertices.filter((_, i) => i % 8 === 1);
      expect(Math.max(...high)).toBeLessThan(TALL * 1.15);
      expect(Math.min(...high)).toBeGreaterThanOrEqual(0);
    }
  });
});
