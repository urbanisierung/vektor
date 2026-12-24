import { Area } from "@vektor/newyork";
import { Building, COVER_SIDE, Road, Zone } from "@vektor/wayleave-wasm";
import { describe, expect, it } from "vite-plus/test";
import { growPatch, leafTints, PATCH } from "./trees_place";

const flat = (kind: number) => ({
  cover: new Uint8Array(COVER_SIDE ** 2).fill(kind),
  height: () => 5,
});
const none = new Uint32Array(0);
/** Patch 8, 8 begins at the world's middle. */
const places = (data: Float32Array) =>
  Array.from({ length: data.length / 8 }, (_, i) => [data[i * 8]!, data[i * 8 + 2]!] as const);

/** A straight road along x at z. */
function road(kind: number, z: number): Uint32Array<ArrayBuffer> {
  const words = new Uint32Array(Road.words);
  const f = new Float32Array(words.buffer);
  words[Road.kind] = kind;
  f.set([0, z, PATCH / 2, z, PATCH, z], Road.curveF);
  f[Road.lengthF] = PATCH;
  return words;
}

describe("trees", () => {
  it("fills a wood, the same every time, and nothing grows on water", () => {
    const wood = growPatch(8, 8, flat(Area.wood), none, none, false);
    expect(wood.length / 8).toBeGreaterThan(2000);
    expect(growPatch(8, 8, flat(Area.wood), none, none, false)).toEqual(wood);
    expect(growPatch(8, 8, flat(Area.wood), none, none, true).length).toBeLessThan(wood.length);
    expect(growPatch(8, 8, flat(Area.water), road(1, 200), none, false).length).toBe(0);
  });

  it("keeps roads and lots free, and lines avenues", () => {
    const wood = places(growPatch(8, 8, flat(Area.wood), road(0, 200), none, false));
    expect(wood.some(([, z]) => Math.abs(z - 200) < 7)).toBe(false);
    const buildings = new Uint32Array(Building.words);
    const f = new Float32Array(buildings.buffer);
    f.set([256, 5, 256, 0, 1], Building.xF);
    buildings[Building.size] = (4 | (4 << 8) | (Zone.shops << 24)) >>> 0;
    f[Building.builtF] = 1;
    const around = places(growPatch(8, 8, flat(Area.wood), none, buildings, false));
    expect(around.some(([x, z]) => Math.abs(x - 256) < 16 && Math.abs(z - 256) < 16)).toBe(false);
    const avenue = places(growPatch(8, 8, flat(Area.town), road(1, 200), none, false));
    expect(avenue.length).toBeGreaterThan(60);
    expect(avenue.every(([, z]) => Math.abs(Math.abs(z - 200) - 10.4) < 0.1)).toBe(true);
  });

  it("turns the leaves through the year", () => {
    const [spring, autumn] = [leafTints(30)[0]!, leafTints(195)[0]!];
    expect(spring[1]).toBeGreaterThan(spring[0]);
    expect(autumn[0]).toBeGreaterThan(autumn[1]);
    expect(leafTints(360)).toEqual(leafTints(0));
  });
});
