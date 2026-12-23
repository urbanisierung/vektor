import { PLACES } from "@vektor/incidents";
import { describe, expect, test } from "vite-plus/test";
import { BEDS, createStepper, MELODY, ROOMS, roomOf, SURFACES } from "./score";

describe("rooms", () => {
  test("every area has a floor and an air of its own", () => {
    for (const area of [...PLACES, "spine", "upper", "stairs", "deadend"] as const) {
      const room = roomOf(area);
      expect(SURFACES).toContain(room.surface);
      expect(BEDS).toContain(room.bed);
    }
    expect(Object.keys(ROOMS)).toHaveLength(PLACES.length + 4);
    expect(roomOf("nodes")).toEqual({ surface: "metal", bed: "nodes" });
    expect(roomOf("rooftop").surface).toBe("gravel");
    expect(roomOf("vault").surface).toBe("stone");
  });
});

/** Steps heard over a walk of `metres`, a frame every `frame` metres. */
const walk = (stride: number, speed: number, metres: number): number => {
  const step = createStepper();
  let steps = 0;
  for (let m = 0; m <= metres + 1e-9; m += stride) steps += Number(step(m, speed));
  return steps;
};

describe("steps", () => {
  test("one every 0.75 m walking, every 0.95 m running", () => {
    expect(walk(0.05, 3.2, 7.5)).toBeGreaterThanOrEqual(9);
    expect(walk(0.05, 3.2, 7.5)).toBeLessThanOrEqual(10);
    expect(walk(0.05, 5.5, 9.5)).toBeGreaterThanOrEqual(9);
    expect(walk(0.05, 5.5, 9.5)).toBeLessThanOrEqual(10);
  });

  test("standing is silent, and a fresh walk starts over", () => {
    const step = createStepper();
    expect(step(100, 0)).toBe(false);
    expect(step(100, 0)).toBe(false);
    expect(step(0, 3)).toBe(false);
    expect(step(0.8, 3)).toBe(true);
  });
});

test("the elevator plays 16 bars", () => {
  for (const [beat, , beats] of MELODY) expect(beat + beats).toBeLessThanOrEqual(64);
});
