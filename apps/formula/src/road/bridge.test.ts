import { readFile } from "node:fs/promises";
import { LAYOUT, openRoad, type Road } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import type { V3 } from "@vektor/shell/shape";
import { beforeAll, describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { readLand } from "../land/read";
import type { Ground } from "../part";
import { heightAt, prepare } from "../venue/ground";
import { type Bridge, buildBridge, carve, planBridge, shadeOf } from "./bridge";
import { layPoints, sidesOf, sinkUnder } from "./lay";

const file = (path: string) => readFile(new URL(path, import.meta.url));
const { crossing, venue } = CIRCUITS[3]!;

/** The triangles that lie over or under places, by squares of 2 m. */
function columnsOf(meshes: readonly { vertices: Float32Array; indices: Uint32Array }[]) {
  const cells = new Map<string, V3[][]>();
  for (const { vertices: v, indices } of meshes)
    for (let i = 0; i < indices.length; i += 3) {
      const t = [0, 1, 2].map((k) => {
        const o = indices[i + k]! * 8;
        return [v[o]!, v[o + 1]!, v[o + 2]!] as V3;
      });
      const range = (k: number) => [
        Math.floor(Math.min(...t.map((p) => p[k]!)) / 2),
        Math.floor(Math.max(...t.map((p) => p[k]!)) / 2),
      ];
      const [[x0, x1], [z0, z1]] = [range(0), range(2)] as [number[], number[]];
      for (let x = x0!; x <= x1!; x++)
        for (let z = z0!; z <= z1!; z++) {
          const key = `${x},${z}`;
          cells.set(key, [...(cells.get(key) ?? []), t]);
        }
    }
  /** Heights of all that is hit by a plumb line. */
  return (x: number, z: number): number[] =>
    (cells.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) ?? []).flatMap(([a, b, c]) => {
      const det = (b![2] - c![2]) * (a![0] - c![0]) + (c![0] - b![0]) * (a![2] - c![2]);
      if (Math.abs(det) < 1e-6) return [];
      const p = ((b![2] - c![2]) * (x - c![0]) + (c![0] - b![0]) * (z - c![2])) / det;
      const q = ((c![2] - a![2]) * (x - c![0]) + (a![0] - c![0]) * (z - c![2])) / det;
      if (p < 0 || q < 0 || p + q > 1) return [];
      return [p * a![1] + q * b![1] + (1 - p - q) * c![1]];
    });
}

describe.each([false, true])("the bridge, lean %s", (lean) => {
  let road: Road;
  let ground: Ground;
  let bridge: Bridge;
  let hits: ReturnType<typeof columnsOf>;
  let wall: (s: number, right: boolean) => number;
  beforeAll(async () => {
    const wasm = await file("../../../../packages/formula-wasm/dist/sim.wasm");
    road = openRoad(await loadSim(wasm, LAYOUT), 3);
    const land = await file("../../public/suzuka/land.bin");
    ground = readLand(new Uint8Array(land).buffer);
    prepare(road, venue, ground);
    bridge = planBridge(road, crossing!);
    sinkUnder(layPoints(road, 2, bridge.tight), ground);
    carve(bridge, ground);
    hits = columnsOf(
      buildBridge(bridge, ground, lean).map(({ vertices, indices }) => ({
        vertices,
        indices: new Uint32Array(indices),
      })),
    );
    const sides = sidesOf(road);
    wall = (s, right) => sides.value(s, right, "wall");
  });

  test("it leaves 4.85 metres between the lower road's walls", () => {
    for (let u = crossing!.under - 26; u <= crossing!.under + 26; u += 0.7)
      for (let d = -wall(u, false); d <= wall(u, true); d += 0.45) {
        const [x, y, z] = bridge.at([u, d]);
        for (const high of hits(x, z)) expect(high - y, `u ${u}, d ${d}`).toBeGreaterThan(4.85);
      }
  });

  test("the upper road lies on it without a gap, and nothing stands on the road", () => {
    const { over } = crossing!;
    for (let s = over - 22; s <= over + 22; s += 0.7)
      for (let d = -wall(s, false); d <= wall(s, true); d += 0.45) {
        const [x, y, z] = bridge.at([s, d]);
        const found = hits(x, z);
        for (const high of found) expect(high - y, `s ${s}, d ${d}`).toBeLessThan(0.05);
        const [from, to] = [bridge.meet(d, -bridge.face[-1]).s, bridge.meet(d, bridge.face[1]).s];
        if (s < Math.min(from, to) || s > Math.max(from, to)) continue;
        expect(y - Math.max(-1e9, ...found), `s ${s}, d ${d}`).toBeLessThan(1.1);
      }
  });

  test("the road's ground does not hang over the deck's edge", () => {
    const points = layPoints(road, lean ? 4 : 2, bridge.tight);
    for (let o = 0; o < points.length; o += 8) {
      const [d, s] = [points[o + 6]!, points[o + 7]!];
      if (s < bridge.tight.from || s > bridge.tight.to) continue;
      expect(Math.abs(d)).toBeLessThan(bridge.half(s, d < 0 ? -1 : 1));
    }
  });

  test("the land meets the walls and comes through nowhere", () => {
    let paved = 0;
    for (const bank of [-1, 1] as const)
      for (let u = crossing!.under - 30; u <= crossing!.under + 30; u += 0.7)
        for (let q = wall(u, bank > 0); q < bridge.face[bank] + 5.6; q += 0.45) {
          const [x, y, z] = bridge.at([u, bank * q]);
          const land = heightAt(ground, x, z);
          const found = hits(x, z).filter((high) => high < y + 9);
          // Before the wall and under the deck it is the lower road's.
          if (q < bridge.face[bank] && found.length) expect(land - y).toBeLessThan(0.1);
          if (q <= bridge.face[bank] + 0.5 || !found.length) continue;
          paved++;
          expect(land, `bank ${bank}, u ${u}, q ${q}`).toBeLessThan(Math.max(...found) + 0.02);
        }
    expect(paved).toBeGreaterThan(150);
  });

  test("cameras see over it and under it, not through it", () => {
    const hides = shadeOf(bridge);
    const { over, under } = crossing!;
    const up = (at: readonly [number, number], y: number): V3 => {
      const [x, h, z] = bridge.at(at);
      return [x, h + y, z];
    };
    expect(hides(up([under - 50, 0], 1.5), up([under + 50, 0], 0.5))).toBe(false);
    expect(hides(up([over - 40, 0], 3), up([over + 40, 0], 2))).toBe(false);
    expect(hides(up([over, 0], 20), up([under, 0], 0.5))).toBe(true);
    expect(hides(up([under - 40, 0], 1.5), up([over, 0], 0.4))).toBe(true);
    // The television asks the whole land: nothing of the upper road stands in the way below.
    // Through the bank from one road to the other.
    expect(hides(up([under, 0], 1), up([over - 30, 0], -3))).toBe(true);
  });

  test("it is small", () => {
    const pieces = buildBridge(bridge, ground, lean);
    const triangles = pieces.reduce((sum, { indices }) => sum + indices.length / 3, 0);
    expect(triangles).toBeLessThan(lean ? 1600 : 6000);
  });
});
