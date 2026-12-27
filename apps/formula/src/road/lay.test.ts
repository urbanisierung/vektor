import { readFile } from "node:fs/promises";
import { ANSWER, LAYOUT, openRoad, type Road, Surface } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { beforeAll, describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { readLand } from "../land/read";
import { heightAt, prepare } from "../venue/ground";
import {
  COLUMNS,
  EDGES,
  KERB,
  layCover,
  layFacts,
  layPoints,
  REACH,
  sidesOf,
  sinkUnder,
} from "./lay";

/** Metres from a road to the one on a bridge above it. */
const UNDER_BRIDGE = 4.5;
const file = (path: string) => readFile(new URL(path, import.meta.url));
describe.each(CIRCUITS.map((it, i) => [it.folder, i] as const))("%s", (folder, index) => {
  let road: Road;
  let points: Float32Array;
  beforeAll(async () => {
    const wasm = await file("../../../../packages/formula-wasm/dist/sim.wasm");
    road = openRoad(await loadSim(wasm, LAYOUT), index);
    points = layPoints(road);
  });
  const point = (row: number, column: number) => points.subarray((row * COLUMNS + column) * 8);

  test("rows run from left to right and end where they began", () => {
    const rows = points.length / 8 / COLUMNS;
    expect((rows - 1) % 24).toBe(0);
    for (let r = 0; r < rows; r++) {
      for (let c = 1; c < COLUMNS; c++)
        expect(point(r, c)[6]!).toBeGreaterThanOrEqual(point(r, c - 1)[6]! - 1e-4);
      const width = sidesOf(road).value(point(r, 0)[7]!, true, "width");
      expect(point(r, EDGES[1])[6]).toBeCloseTo(width, 3);
    }
    for (let c = 0; c < COLUMNS; c++)
      for (let k = 0; k < 3; k++) expect(point(rows - 1, c)[k]).toBeCloseTo(point(0, c)[k]!, 2);
    expect(points.every(Number.isFinite)).toBe(true);
  });

  test("the kerb is as broad as the one that cars feel", () => {
    const sides = sidesOf(road);
    for (let s = 5; s < road.length; s += 10) {
      if (sides.value(s, true, "kerb") < 0.02) continue;
      const width = sides.value(s, true, "width");
      const found = road.at([s, width + KERB - 0.03, s, width + KERB + 0.03]);
      expect(found[6]).toBe(Surface.kerb);
      expect(found[ANSWER + 6]).not.toBe(Surface.kerb);
    }
  });

  test("what is seen beside the road is what cars feel there", () => {
    const cover = layCover(
      road,
      CIRCUITS[index]!.painted,
      false,
      undefined,
      CIRCUITS[index]!.look?.closed,
    );
    const sides = sidesOf(road);
    const names = [Surface.asphalt, Surface.gravel, Surface.paint, Surface.concrete] as number[];
    let [same, all] = [0, 0];
    for (let s = 5; s < road.length; s += 10)
      for (const right of [false, true]) {
        const width = sides.value(s, right, "width");
        const wall = sides.value(s, right, "wall") - width;
        for (let b = KERB + 0.4; b < Math.min(wall, REACH) - 1; b += 1.7) {
          const x = Math.floor((s / road.length) * cover.width);
          const y = Math.floor((b / REACH) * (cover.height / 2)) + (right ? cover.height / 2 : 0);
          const shares = [...cover.data.subarray((y * cover.width + x) * 4).subarray(0, 4)];
          const rest = 255 - shares.reduce((a, v) => a + v, 0);
          const best = Math.max(...shares, rest);
          const seen = best === rest ? Surface.grass : names[shares.indexOf(best)]!;
          const felt = road.at([s, (right ? 1 : -1) * (width + b)])[6]!;
          all++;
          if (seen === felt || (seen === Surface.paint && felt === Surface.asphalt)) same++;
        }
      }
    expect(same / all).toBeGreaterThan(0.97);
  });

  /** Texels where no ground has half. */
  const gaps = (closed: boolean): number => {
    const { data } = layCover(road, CIRCUITS[index]!.painted, false, undefined, closed);
    let count = 0;
    for (let o = 0; o < data.length; o += 4) {
      const hard = data[o]! + data[o + 2]! + data[o + 3]!;
      const gravel = data[o + 1]!;
      if (Math.max(hard, gravel, 255 - hard - gravel) < 122) count++;
    }
    return count;
  };

  test.runIf(CIRCUITS[index]!.look?.closed)("one ground always has half", () => {
    expect(gaps(false)).toBeGreaterThan(20);
    expect(gaps(true)).toBe(0);
  });

  test.runIf(index === 0)("the facts follow the ideal line", () => {
    const facts = layFacts(road);
    const n = facts.length / 8;
    const at = (s: number, k: number) => facts[(n + Math.round(s)) * 4 + k]!;
    // The slowest bend goes right, and one brakes hard on the way to it.
    expect(at(1400, 3)).toBeGreaterThan(0.01);
    expect(at(2720, 3)).toBeLessThan(-0.004);
    let hardest = 0;
    for (let s = 1200; s < 1390; s++) hardest = Math.max(hardest, at(s, 2));
    expect(hardest).toBeGreaterThan(0.5);
    expect(at(900, 2)).toBeLessThan(0.1);
    expect(facts.every(Number.isFinite)).toBe(true);
  });

  test("nothing pokes through the ground anywhere on the lap", async () => {
    const bytes = await file(`../../public/${folder}/land.bin`);
    // As the page does it.
    const ground = readLand(new Uint8Array(bytes).buffer);
    prepare(road, CIRCUITS[index]!.venue, ground);
    sinkUnder(points, ground);
    const rows = points.length / 8 / COLUMNS - 1;
    const buried: string[] = [];
    // Ground by squares of 4 m, to find another piece of road above this one.
    const over = new Map<string, number[]>();
    for (let r = 0; r < rows; r++)
      for (let c = 2; c < COLUMNS - 2; c++) {
        const p = point(r, c);
        const key = `${Math.floor(p[0]! / 4)},${Math.floor(p[2]! / 4)}`;
        if (!over.get(key)?.push(r, p[1]!)) over.set(key, [r, p[1]!]);
      }
    for (let r = 0; r < rows; r++)
      for (let c = 3; c < COLUMNS - 3; c++) {
        const p = point(r, c);
        const deep = p[1]! - heightAt(ground, p[0]!, p[2]!);
        if (deep < 0.05)
          buried.push(`land at s ${p[7]!.toFixed(0)}, d ${p[6]!.toFixed(1)}: ${deep}`);
        const others = over.get(`${Math.floor(p[0]! / 4)},${Math.floor(p[2]! / 4)}`) ?? [];
        for (let i = 0; i < others.length; i += 2) {
          const apart = Math.abs(others[i]! - r);
          if (
            Math.min(apart, rows - apart) > 60 &&
            others[i + 1]! > p[1]! - 0.02 &&
            others[i + 1]! < p[1]! + UNDER_BRIDGE
          )
            buried.push(`road ${others[i]! * 2} over s ${p[7]!.toFixed(0)}, d ${p[6]!.toFixed(1)}`);
        }
      }

    expect(buried.slice(0, 20)).toEqual([]);
  });
});
