import { make } from "@vektor/hudson/landmarks/model";
import { describe, expect, it } from "vite-plus/test";
import file from "../../../data/tokyo.json";
import places from "../../../../../packages/cities/places/tokyo.json";
import { readCourse } from "../../course/course";
import { MODELS } from "./models";
import { deckAt } from "./models/bridge";
import { decksOf, piersOf } from "./street/deck";
import overhead from "./overhead/overhead.json";
import { strokes, WORDS } from "./street/script";
import signs from "./street/signs.json";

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
  it("lays a deck wherever the course leaves the ground, on piers beside its lower turns", () => {
    const decks = decksOf(course);
    points.forEach((p, i) => {
      if (p.deck) expect(decks.some((d) => i * 4 >= d.from && i * 4 <= d.to)).toBe(true);
    });
    const legs = decks.flatMap((d) => piersOf(course, d));
    expect(legs.length).toBeGreaterThan(20);
    for (const i of legs)
      for (const [j, q] of points.entries())
        if (Math.abs(i - j) > 12 && q.y < points[i]!.y)
          expect(Math.hypot(q.x - points[i]!.x, q.z - points[i]!.z)).toBeGreaterThan(q.half + 3);
  });
  it("keeps the low bridges beside the course below it, and their walls out of it", () => {
    for (const rail of overhead.rails)
      for (let i = 0; i < rail.length; i += 3)
        expect(beside(rail[i]!, rail[i + 2]!)).toBeGreaterThan(1);
    for (const flat of overhead.flats)
      for (let i = 0; i < flat.length; i += 3) {
        const [x, y, z] = [flat[i]!, flat[i + 1]!, flat[i + 2]!];
        for (const p of points)
          if (Math.abs(p.y - y) < 3.5 && Math.hypot(p.x - x, p.z - z) < p.half)
            expect(y, `${x}, ${z}`).toBeLessThan(p.y);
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
