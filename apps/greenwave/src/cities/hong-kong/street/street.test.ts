import { VEHICLES_HALF } from "@vektor/greenwave-wasm";
import { describe, expect, it } from "vite-plus/test";
import file from "../../../../data/hong-kong.json";
import { readCourse, SPACING } from "../../../course/course";
import { strokes } from "./script";
import { SHAPES, sizeOf } from "./shapes";
import signs from "./signs.json";
import { traffic } from "./traffic";
import { LINES, RAILS, tramModel } from "./trams";
import trams from "./trams.json";

const course = readCourse(file);
const { points } = course;
/** Metres beside the course's edge; under 0: in it. */
const beside = (x: number, z: number): number => {
  let [best, room] = [Infinity, 0];
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) [best, room] = [d, d - p.half];
  }
  return room;
};
/** Least and most of x, y, z over meshes. */
const bounds = (meshes: readonly { build(crease: number): { vertices: Float32Array } }[]) => {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const mesh of meshes)
    mesh.build(30).vertices.forEach((v, i) => {
      if (i % 8 > 2) return;
      low[i % 8] = Math.min(low[i % 8]!, v);
      high[i % 8] = Math.max(high[i % 8]!, v);
    });
  return { low, high };
};

describe("Hong Kong's streets", () => {
  it("has 6 to 10 trams, none within the course", () => {
    expect(trams.length).toBeGreaterThanOrEqual(6);
    expect(trams.length).toBeLessThanOrEqual(10);
    for (const [x = 0, z = 0, heading = 0] of trams) {
      const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
      for (let long = -4.15; long <= 4.16; long += 0.83)
        for (const wide of [-0.99, 0.99])
          expect(
            beside(x + dx * long - dz * wide, z + dz * long + dx * wide),
            `${x}, ${z}`,
          ).toBeGreaterThan(0.5);
    }
  });
  it("lays its rails on the road, never on a deck", () => {
    for (const [from, to] of LINES)
      for (let i = Math.floor(from / SPACING); i <= Math.ceil(to / SPACING); i++) {
        expect(points[i]!.deck, `${i * SPACING} m`).toBe(false);
        for (const rail of RAILS) expect(Math.abs(rail) + 0.05).toBeLessThan(points[i]!.road);
      }
  });
  it("builds a tram as large as one, in under 6000 triangles", () => {
    const { body, pole } = tramModel();
    const { low, high } = bounds(body);
    expect(high[0]! - low[0]!).toBeCloseTo(1.98, 1);
    expect(high[2]! - low[2]!).toBeCloseTo(8.3, 1);
    expect(high[1]!).toBeCloseTo(4.75, 1);
    const triangles = [...body, pole].reduce((n, m) => n + m.triangles, 0);
    expect(triangles).toBeLessThan(6000);
  });
  it("hangs its signs higher than a bus over the road", () => {
    expect(signs.length).toBeGreaterThan(300);
    for (const [x = 0, y = 0, z = 0, way = 0, shape = 0, size = 0, from = 0] of signs) {
      const reach = from + sizeOf(shape)[0] * size;
      const [tx, tz] = [x + Math.sin(way) * reach, z + Math.cos(way) * reach];
      const near = points.reduce((a, p) =>
        Math.hypot(p.x - tx, p.z - tz) < Math.hypot(a.x - tx, a.z - tz) ? p : a,
      );
      // `y` is its lower edge.
      expect(y - near.y, `${x}, ${z}`).toBeGreaterThan(beside(tx, tz) < 0 ? 5 : 2.8);
    }
  });
  it("can write every sign", () => {
    for (const { word } of SHAPES) expect(strokes(word, 1).length).toBeGreaterThan(word.length * 2);
  });
  it("makes those that cross as large as the sim has them", () => {
    traffic().looks.forEach((l, kind) => {
      const [half, up, long] = VEHICLES_HALF[kind as 0 | 1 | 2];
      const { low, high } = bounds(Object.values(l).filter((m) => m.triangles));
      expect(Math.max(-low[0]!, high[0]!)).toBeLessThan(half + 0.15);
      expect(Math.max(-low[2]!, high[2]!)).toBeLessThan(long + 0.1);
      expect(high[1]!).toBeLessThan(kind === 2 ? 4.45 : up * 2 + 0.3);
      expect(high[1]!).toBeGreaterThan(kind === 2 ? 4.3 : up * 2 - 0.1);
    });
  });
});
