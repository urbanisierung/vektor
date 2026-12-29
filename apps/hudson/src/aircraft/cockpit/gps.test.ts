import { describe, expect, it } from "vite-plus/test";
import { Area, COVER_SIDE, HALF } from "@vektor/newyork";
import { coverAt, createMap, drawMap, halve, MAP_COLOURS, MAP_HEIGHT, MAP_WIDTH, OWN } from "./gps";

/** Water east of x = 0, park north of z = 0 on the west side, town elsewhere. */
function land(): Uint8Array {
  const cover = new Uint8Array(COVER_SIDE * COVER_SIDE);
  for (let j = 0; j < COVER_SIDE; j++) {
    for (let i = 0; i < COVER_SIDE; i++) {
      const x = i * 20 - HALF;
      const z = j * 20 - HALF;
      cover[j * COVER_SIDE + i] = x > 0 ? Area.water : z < 0 ? Area.grass : Area.town;
    }
  }
  return cover;
}
const picture = (x: number, z: number, heading: number): Uint8Array => {
  const out = new Uint8Array(MAP_WIDTH * MAP_HEIGHT * 4);
  drawMap(out, land(), x, z, heading, new Float32Array(2), 0);
  return out;
};
const at = (out: Uint8Array, px: number, py: number): number[] =>
  Array.from(out.subarray((py * MAP_WIDTH + px) * 4, (py * MAP_WIDTH + px) * 4 + 3));

describe("moving map", () => {
  const cover = land();

  it("reads the cover at a place, and water beyond the map", () => {
    expect(coverAt(cover, 100, 100)).toBe(Area.water);
    expect(coverAt(cover, -100, -100)).toBe(Area.grass);
    expect(coverAt(cover, -100, 100)).toBe(Area.town);
    expect(coverAt(cover, -1e6, 0)).toBe(Area.water);
  });

  it("shows what lies ahead at the top: heading north", () => {
    const out = picture(-1000, 0, 0);
    expect(at(out, OWN[0], 10)).toEqual(MAP_COLOURS[Area.grass]);
    expect(at(out, OWN[0], MAP_HEIGHT - 10)).toEqual(MAP_COLOURS[Area.town]);
    expect(at(out, MAP_WIDTH - 5, OWN[1])).toEqual(MAP_COLOURS[Area.water]);
  });

  it("turns with the heading: flying east the water is ahead", () => {
    const out = picture(-200, 100, Math.PI / 2);
    expect(at(out, OWN[0], 10)).toEqual(MAP_COLOURS[Area.water]);
  });

  it("marks the own aircraft", () => {
    expect(at(picture(-1000, 500, 0), OWN[0], OWN[1])).toEqual([255, 255, 255]);
  });

  it("halves by averaging", () => {
    const small = new Uint8Array(4);
    halve(new Uint8Array([0, 0, 0, 255, 100, 0, 0, 255, 0, 40, 0, 255, 0, 0, 8, 255]), 2, 2, small);
    expect([...small]).toEqual([25, 10, 2, 255]);
  });
});

/** Mip and width of each write into a texture `width` pixels wide. */
const written = (width: number, format = "rgba8unorm-srgb"): [number | undefined, number][] => {
  const calls: [number | undefined, number][] = [];
  const queue = {
    writeTexture: (to: GPUTexelCopyTextureInfo, _: unknown, __: unknown, size: number[]) =>
      calls.push([to.mipLevel, size[0]!]),
  } as unknown as GPUQueue;
  createMap(queue, { width, format } as GPUTexture, 0, land()).update(1, 0, 0, 0);
  return calls;
};

it("fills the same part of a texture with half the pixels", () => {
  expect(written(1024)).toEqual([
    [0, 256],
    [1, 128],
    [2, 64],
    [3, 32],
  ]);
  expect(written(512)).toEqual([
    [0, 128],
    [1, 64],
    [2, 32],
    [3, 16],
  ]);
  // Packed, whole blocks only: the last level would be 8 x 6.
  expect(written(256, "etc2-rgb8unorm-srgb")).toEqual([
    [0, 64],
    [1, 32],
    [2, 16],
  ]);
});

it("every kind of land has a colour", () => {
  expect(MAP_COLOURS).toHaveLength(Math.max(...Object.values(Area)) + 1);
});
