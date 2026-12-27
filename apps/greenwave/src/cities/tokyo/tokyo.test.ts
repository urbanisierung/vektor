import { make } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import file from "../../../data/tokyo.json";
import places from "../../../../../packages/cities/places/tokyo.json";
import { readCourse } from "../../course/course";
import { MODELS } from "./models";
import { deckAt } from "./models/bridge";
import overhead from "./overhead/overhead.json";
import { strokes, WORDS } from "./street/script";
import signs from "./street/signs.json";

const { points } = readCourse(file);
/** Metres beside the course's edge; under 0: in it. */
const beside = (x: number, z: number): number => {
  let [best, room] = [Infinity, 0];
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) [best, room] = [d, d - p.half];
  }
  return room;
};

describe("Tokyo", () => {
  it("has no leg of the expressway in the course", () => {
    for (const { at, side, legs } of overhead.piers)
      for (const off of legs) {
        const [x, z] = [at[0]! + side[0]! * off, at[2]! + side[1]! * off];
        expect(beside(x, z), `${x}, ${z}`).toBeGreaterThan(1.4);
      }
  });
  it("hangs its signs beside the course, a bus's height over it", () => {
    for (const [x = 0, y = 0, z = 0] of signs) {
      const near = points.reduce((a, p) =>
        Math.hypot(p.x - x, p.z - z) < Math.hypot(a.x - x, a.z - z) ? p : a,
      );
      expect(beside(x, z)).toBeGreaterThan(0);
      expect(y - near.y).toBeGreaterThan(3.2);
    }
  });
  it("can write every word", () => {
    for (const word of WORDS) expect(strokes(word, 1).length).toBeGreaterThan(3);
  });
  it("has the bridge's roadway where the map has it", () => {
    const { deck = [] } = places.landmarks[0]!;
    for (const [x = 0, z = 0, y = 0] of deck)
      expect(deckAt((x - 3150.8) * 0.932 + (z - 2552.9) * 0.3625)).toBeCloseTo(y, 1);
  });
  it("makes every model within its budget", () => {
    for (const model of MODELS) {
      const { pieces } = make(model);
      const of = (level: "near" | "far"): number =>
        pieces
          .filter((p) => p.level !== (level === "near" ? "far" : "near"))
          .reduce((n, p) => n + p.indices.length / 3, 0);
      expect(of("near"), model.id).toBeLessThan(60000);
      expect(of("far"), model.id).toBeLessThan(9000);
      for (const { vertices } of pieces)
        expect(vertices.every(Number.isFinite), model.id).toBe(true);
    }
  });
});
