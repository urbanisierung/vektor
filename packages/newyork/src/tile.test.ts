import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock } from "./block";
import {
  Area,
  COLUMNS,
  COVER_SIDE,
  HALF,
  LAND_SIDE,
  readLand,
  readTile,
  TILE,
  unpack,
} from "./tile";

const file = async (path: string) =>
  unpack(new Uint8Array(await readFile(new URL(`../data/${path}`, import.meta.url))));
const pair = (v: number) => [(v << 16) >> 16, v >> 16] as const;
/** The Empire State Building. */
const EMPIRE = { x: -1321, z: -2048, height: 443 };
const column = Math.floor((EMPIRE.x + HALF) / TILE);
const row = Math.floor((EMPIRE.z + HALF) / TILE);

describe("the city's files", () => {
  it("hold the Empire State Building where it stands, as tall as it is", async () => {
    const tile = readTile(await file(`tiles/${column}_${row}.bin`));
    const { top, points, sizes, rings, kind } = tile.buildings;
    expect(top[0]! / 10).toBeGreaterThan(EMPIRE.height - 5);
    expect(sizes.reduce((a, b) => a + b, 0) * 2).toBe(points.length);
    expect(rings.reduce((a, b) => a + b, 0)).toBe(sizes.length);
    expect(kind.length).toBe(top.length);
    expect(tile.roads.kind.length).toBe(tile.roads.sizes.length);
    const x = column * TILE - HALF + points[0]! / 8;
    const z = row * TILE - HALF + points[1]! / 8;
    expect(Math.hypot(x - EMPIRE.x, z - EMPIRE.z)).toBeLessThan(120);
  });

  it("know which buildings have a model of their own", async () => {
    const { mark, top } = readTile(await file(`tiles/${column}_${row}.bin`)).buildings;
    expect(mark.length).toBe(top.length);
    expect(mark[0]).toBe(21); // the Empire State Building
    expect(mark.filter((id) => id === 0).length).toBeGreaterThan(mark.length * 0.9);
  });

  it("carry the Brooklyn Bridge over the river and send streets one way", async () => {
    const [x, z] = [-2222, 2700];
    const [c, r] = [Math.floor((x + HALF) / TILE), Math.floor((z + HALF) / TILE)];
    const { roads } = readTile(await file(`tiles/${c}_${r}.bin`));
    const count = roads.sizes.reduce((a, b) => a + b, 0);
    expect(roads.height.length).toBe(count);
    expect(roads.way.length).toBe(roads.sizes.length);
    const own: number[] = [];
    for (let i = 0, at = 0; i < roads.sizes.length; at += roads.sizes[i++]!)
      if (roads.bridge[i] === 1) own.push(...roads.height.subarray(at, at + roads.sizes[i]!));
    expect(Math.max(...own)).toBe(430);
    const midtown = readTile(await file(`tiles/${column}_${row}.bin`)).roads.way;
    expect(midtown.filter((w) => w > 0).length).toBeGreaterThan(midtown.length / 5);
  });

  it("become walls that face out and roofs that face up", async () => {
    const tile = readTile(await file(`tiles/${column}_${row}.bin`));
    const block = buildBlock(tile, column, row)!;
    let up = 0;
    for (let i = 0; i < block.corners.length; i += 6) {
      const a = pair(block.corners[i]!);
      const b = pair(block.corners[i + 2]!);
      const c = pair(block.corners[i + 4]!);
      up += (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) >= 0 ? 0 : 1;
    }
    expect(up).toBe(0);
    // By the first building's walls its area comes out positive: the outline runs the agreed way.
    let area = 0;
    for (let i = 0; i < block.walls.length; i += 3) {
      if ((block.walls[i + 2]! & 0xffff) !== 0) continue;
      const [ax, az] = pair(block.walls[i]!);
      const [bx, bz] = pair(block.walls[i + 1]!);
      area += ax * bz - bx * az;
    }
    expect(area).toBeGreaterThan(0);
    expect(buildBlock(tile, column, row, 100)!.buildings.length).toBeLessThan(
      block.buildings.length / 5,
    );
    expect(buildBlock(tile, column, row, 1000)).toBeNull();
  });

  it("know land from water", async () => {
    const { heights, cover } = readLand(await file("land.bin"));
    expect(heights.length).toBe(LAND_SIDE ** 2);
    const at = (x: number, z: number) =>
      cover[Math.round((z + HALF) / 20) * COVER_SIDE + Math.round((x + HALF) / 20)];
    expect(at(-5500, 6500)).toBe(Area.water); // the Upper Bay
    expect(at(EMPIRE.x, EMPIRE.z)).toBe(Area.town);
    expect([Area.grass, Area.wood, Area.pitch]).toContain(at(250, -5900)); // Central Park
  });

  it("are all there", async () => {
    const index = JSON.parse(
      await readFile(new URL("../data/index.json", import.meta.url), "utf8"),
    ) as { sizes: number[] };
    expect(index.sizes.length).toBe(COLUMNS ** 2);
  });

  it("are refused when broken", async () => {
    const bytes = await file(`tiles/${column}_${row}.bin`);
    expect(() => readTile(bytes.slice(0, 5000))).toThrow("cut off");
    expect(() => readTile(bytes.slice(4))).toThrow("not a tile");
  });
});
