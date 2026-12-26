import { expect, it } from "vite-plus/test";
import file from "../../data/new-york.json";
import { placeAt, readCourse, SPACING } from "./course";

const course = readCourse(file);
const { points, signals, length } = course;

it("leads from Columbus Circle to Brooklyn", () => {
  expect(length).toBeGreaterThan(9000);
  expect(length).toBeLessThan(11000);
  expect(Math.hypot(points[0]!.x + 1053, points[0]!.z + 4090)).toBeLessThan(60);
  expect(Math.hypot(points.at(-1)!.x + 1255, points.at(-1)!.z - 3690)).toBeLessThan(120);
});

it("has no steps, and no bend that a car cannot take", () => {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(SPACING * 0.9);
    // The hump on the far ramp of the bridge is where one takes off.
    expect(Math.abs(b.y - a.y)).toBeLessThan(a.deck ? 0.65 : 0.4);
  }
  const [p, q] = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ] as [number, number, number, number][];
  for (let s = SPACING; s < length - 2 * SPACING; s += SPACING) {
    placeAt(course, s, p!);
    placeAt(course, s + SPACING, q!);
    const turn = Math.abs(((q![3] - p![3] + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    expect(SPACING / Math.max(turn, 1e-6), `bend at ${s} m`).toBeGreaterThan(9);
  }
});

it("leaves room for two cars everywhere", () => {
  // On the bridge's ramps roads at the same height stand close on both sides.
  points.forEach(({ half, deck }, i) =>
    expect(half, `room at ${i * SPACING} m`).toBeGreaterThan(deck ? 3 : 4.5),
  );
});

it("has signals in order and not too close", () => {
  expect(signals.length).toBeGreaterThan(40);
  for (let i = 1; i < signals.length; i++)
    expect(signals[i]!.s - signals[i - 1]!.s).toBeGreaterThanOrEqual(60);
});
