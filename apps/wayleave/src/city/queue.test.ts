import { describe, expect, it } from "vite-plus/test";
import { createQueue } from "./queue";

const SIDE = 4;
/** All made, none busy. */
const made = () => {
  const queue = createQueue(SIDE);
  const versions = new Uint32Array(SIDE * SIDE).fill(1);
  for (let id = 0; id < versions.length; id++) {
    queue.order(id, versions, 0);
    queue.busy[id] = 0;
  }
  return { queue, versions };
};

describe("queue", () => {
  it("takes the stale chunk nearest to the focus", () => {
    const queue = createQueue(SIDE);
    const versions = new Uint32Array(SIDE * SIDE).fill(1);
    expect(queue.next(versions, 2.5, 1.5, 0)).toBe(6);
    queue.order(6, versions, 0);
    expect([2, 5, 7, 10]).toContain(queue.next(versions, 2.5, 1.5, 0));
  });
  it("has nothing to do when all is as made", () => {
    const { queue, versions } = made();
    expect(queue.next(versions, 0, 0, 10)).toBe(-1);
  });
  it("skips busy chunks", () => {
    const { queue, versions } = made();
    queue.order(0, versions, 0);
    versions[0] = 2;
    expect(queue.next(versions, 0, 0, 10)).toBe(-1);
    queue.busy[0] = 0;
    expect(queue.next(versions, 0, 0, 10)).toBe(0);
  });
  it("remakes neighbours only where there are buildings", () => {
    const { queue, versions } = made();
    versions[5] = 2;
    queue.order(5, versions, 0);
    queue.busy[5] = 0;
    expect(queue.next(versions, 0, 0, 10)).toBe(-1);
    queue.built[5] = 1;
    expect(queue.next(versions, 0, 0, 10)).toBe(0);
    queue.built[5] = 0;
    queue.built[10] = 1;
    expect(queue.next(versions, 0, 0, 10)).toBe(10);
  });
  it("puts stale before frayed", () => {
    const { queue, versions } = made();
    queue.grown[0] = 1;
    versions[15] = 2;
    expect(queue.next(versions, 0, 0, 10)).toBe(15);
  });
  it("remakes a frayed chunk at most every half second", () => {
    const { queue, versions } = made();
    queue.grown[3] = 1;
    expect(queue.next(versions, 0, 0, 0.4)).toBe(-1);
    expect(queue.next(versions, 0, 0, 0.5)).toBe(3);
    queue.order(3, versions, 0.5);
    expect(queue.grown[3]).toBe(0);
  });
});
