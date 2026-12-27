import { expect, test } from "vite-plus/test";
import { answered, brightness, DAY, KEPT, type Memory, recall } from "./memory";

const T = Date.UTC(2027, 0, 4, 17);

test("each visit makes the light last longer", () => {
  let m = answered(undefined, "good", T);
  expect(m.held).toBe(true);
  const breaks: number[] = [];
  for (let i = 0; i < 4; i++) {
    expect(recall(m, m.due)).toBeCloseTo(KEPT, 1);
    breaks.push((m.due - m.last) / DAY);
    m = answered(m, "good", m.due);
  }
  expect(breaks[0]).toBeGreaterThan(1);
  for (let i = 1; i < 4; i++) expect(breaks[i]!).toBeGreaterThan(breaks[i - 1]! * 2);
});

test("a missed card is an ember until it is known again, and then comes sooner than before", () => {
  let m: Memory = answered(undefined, "good", T);
  m = answered(m, "good", m.due);
  const long = m.due - m.last;
  const missed = answered(m, "missed", m.due);
  expect(missed).toMatchObject({ held: false, lapses: 1 });
  expect(brightness(missed, missed.last)).toBeLessThan(0.2);
  const again = answered(missed, "good", missed.last + 300_000);
  expect(again.held).toBe(true);
  expect(again.due - again.last).toBeLessThan(long);
  expect(again.due - again.last).toBeGreaterThanOrEqual(DAY);
});

test("lamps dim, are never out once lit, and dark before", () => {
  const m = answered(undefined, "good", T);
  expect(brightness(undefined, T)).toBe(0);
  expect(brightness(m, T)).toBe(1);
  expect(brightness(m, m.due)).toBeLessThan(0.9);
  expect(brightness(m, T + 60 * DAY)).toBeLessThan(0.3);
  expect(brightness(m, T + 5000 * DAY)).toBeGreaterThan(0.1);
});

test("a hard one comes sooner than a good one", () => {
  const m = answered(undefined, "good", T);
  expect(answered(m, "hard", m.due).due).toBeLessThan(answered(m, "good", m.due).due);
});
