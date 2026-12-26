import { expect, test } from "vite-plus/test";
import {
  createEmitQueue,
  createNoise,
  createSkids,
  EMISSION_FLOATS,
  MAX_EMISSIONS,
  SEGMENT_FLOATS,
  SKID_SEGMENTS,
} from "./cpu";

const emit = (q: ReturnType<typeof createEmitQueue>, amount: number, kind: 0 | 1 | 2 = 0): void =>
  q.emit(kind, 1, 2, 3, 4, 5, 6, amount);

test("the ring wraps and the live window covers it", () => {
  const q = createEmitQueue(10);
  emit(q, 6);
  q.flush(0);
  expect([q.start, q.total, q.highWater]).toEqual([0, 6, 6]);
  emit(q, 6);
  q.flush(0.1);
  expect([q.start, q.total, q.highWater]).toEqual([6, 6, 10]);
  emit(q, 1);
  q.flush(0.2);
  expect(q.start).toBe(2);
});

test("emissions beyond the per-frame budget are dropped", () => {
  const q = createEmitQueue(100_000);
  for (let i = 0; i < MAX_EMISSIONS + 50; i++) emit(q, 1);
  expect([q.count, q.total]).toEqual([MAX_EMISSIONS, MAX_EMISSIONS]);
  q.flush(0);
  emit(q, 1);
  expect(q.count).toBe(1); // the budget is per frame
  const small = createEmitQueue(8);
  emit(small, 100);
  emit(small, 1);
  expect([small.count, small.total]).toEqual([1, 8]); // never more than the ring holds
});

test("records carry their prefix offset and count", () => {
  const q = createEmitQueue(100);
  emit(q, 3);
  emit(q, 2, 1);
  const u = new Uint32Array(q.data.buffer);
  expect([u[3], u[7], u[8]]).toEqual([0, 3, 0]);
  expect([u[EMISSION_FLOATS + 3], u[EMISSION_FLOATS + 7], u[EMISSION_FLOATS + 8]]).toEqual([
    3, 2, 1,
  ]);
});

test("fractional amounts round up with that probability", () => {
  let next = 0.1;
  const q = createEmitQueue(100, () => next);
  emit(q, 2.25);
  expect(q.total).toBe(3);
  next = 0.5;
  emit(q, 2.25);
  expect(q.total).toBe(5);
  emit(q, 0.25);
  expect(q.count).toBe(2); // nothing spawned, no record used
});

test("an average fraction is kept over many frames", () => {
  const q = createEmitQueue(1_000_000);
  let sum = 0;
  for (let i = 0; i < 4000; i++) {
    emit(q, 0.3);
    sum += q.total;
    q.flush(0);
  }
  expect(sum / 4000).toBeCloseTo(0.3, 1);
});

test("everything expiring resets the ring so nothing is simulated", () => {
  const q = createEmitQueue(100);
  emit(q, 5);
  q.flush(1);
  q.flush(2);
  expect(q.highWater).toBe(5);
  q.flush(20);
  expect([q.highWater, q.total]).toEqual([0, 0]);
});

test("a skid ribbon joins its segments and lifts at strength 0", () => {
  const s = createSkids();
  s.add(0, 0, 0, 0, 1, 0);
  expect(s.count).toBe(0);
  s.add(0, 0.01, 0, 0, 1, 0); // too short to make a segment
  expect(s.count).toBe(0);
  s.add(0, 1, 0, 0, 0.5, 0);
  s.add(0, 1, 0, 1, 0.5, 0);
  expect(s.count).toBe(2);
  const second = SEGMENT_FLOATS;
  // The second segment starts where the first ends, with the same side vector.
  expect(s.data.slice(second, second + 4)).toEqual(s.data.slice(4, 8));
  expect(s.data.slice(second + 8, second + 10)).toEqual(s.data.slice(10, 12));
  s.add(0, 1, 0, 2, 0, 0);
  s.add(0, 1, 0, 3, 1, 0);
  expect(s.count).toBe(2);
});

test("the skid ring wraps, reports dirty segments and expires", () => {
  const s = createSkids();
  for (let i = 0; i <= SKID_SEGMENTS + 3; i++) s.add(1, i, 0, 0, 1, 5);
  expect(s.count).toBe(SKID_SEGMENTS);
  expect(s.head).toBe(3);
  expect(s.dirtyCount).toBe(SKID_SEGMENTS);
  s.uploaded();
  s.add(1, SKID_SEGMENTS + 4, 0, 0, 1, 5);
  expect([s.dirtyStart, s.dirtyCount]).toEqual([3, 1]);
  expect(s.visible(20)).toBe(SKID_SEGMENTS);
  expect(s.visible(60)).toBe(0);
  expect(s.count).toBe(0);
});

test("teleports start a new ribbon", () => {
  const s = createSkids();
  s.add(0, 0, 0, 0, 1, 0);
  s.add(0, 40, 0, 0, 1, 0);
  expect(s.count).toBe(0);
});

test("the noise tile is deterministic and wraps without a seam", () => {
  const n = createNoise(64);
  expect(n).toEqual(createNoise(64));
  const at = (x: number, y: number): number => n[(y * 64 + x) * 4] ?? 0;
  for (let y = 0; y < 64; y++) expect(Math.abs(at(63, y) - at(0, y))).toBeLessThan(40);
});

test("what a skipped frame threw is forgotten, what lives goes on", () => {
  const q = createEmitQueue(100);
  emit(q, 6);
  q.flush(0);
  emit(q, 50);
  q.drop();
  emit(q, 2);
  q.flush(0.1);
  expect([q.start, q.count, q.total, q.highWater]).toEqual([6, 1, 2, 8]);
});
