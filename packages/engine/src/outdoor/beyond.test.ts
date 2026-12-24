import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "../renderer/cull";
import {
  borderLoop,
  COLUMNS,
  INSET,
  resamplePeaks,
  RINGS,
  ringRadius,
  SECTORS,
  sectorCorners,
  sectorIndices,
  sectorPoint,
  visibleSectors,
} from "./beyond";

const HALF = 1024;
const REACH = 15000;

describe("the ring mapping", () => {
  const angles = [0, 0.3, Math.PI / 4, 2, 4.5];
  it("starts inside the border, meets it, and ends at reach", () => {
    for (const a of angles) {
      const square = 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
      expect(ringRadius(a, 0, HALF, REACH)).toBeCloseTo((HALF - INSET) * square, 6);
      expect(ringRadius(a, 1, HALF, REACH)).toBeCloseTo(HALF * square, 6);
      expect(ringRadius(a, RINGS - 1, HALF, REACH)).toBeCloseTo(REACH, 6);
    }
  });
  it("is monotone, with growing steps", () => {
    for (const a of angles) {
      let step = 0;
      for (let row = 2; row < RINGS; row++) {
        const next = ringRadius(a, row, HALF, REACH) - ringRadius(a, row - 1, HALF, REACH);
        expect(next).toBeGreaterThan(step);
        step = next;
      }
    }
  });
});

describe("the sectors", () => {
  it("face up: counter-clockwise from above", () => {
    const indices = sectorIndices();
    for (const t of [0, 3, indices.length - 3]) {
      const [a, b, c] = [0, 1, 2].map((k) => sectorPoint(indices[t + k]!, 5, HALF, REACH));
      const up = (b![1]! - a![1]!) * (c![0]! - a![0]!) - (b![0]! - a![0]!) * (c![1]! - a![1]!);
      expect(up).toBeGreaterThan(0);
    }
  });

  it("are culled by the frustum", () => {
    const corners = sectorCorners([0, 0], HALF, REACH, -40, 1000);
    const [view, proj, viewProj] = [mat4(), mat4(), mat4()];
    lookAt(view, [0, 100, 0], [0, 100, -100]); // north
    perspective(proj, 1, 1.5, 0.1);
    multiply(viewProj, proj, view);
    const planes = new Float32Array(24);
    frustumPlanes(planes, 0, viewProj);
    const out = new Uint32Array(SECTORS);
    const count = visibleSectors(out, planes, corners);
    const seen = [...out.subarray(0, count)];
    expect(seen).toContain(0);
    expect(seen).toContain(SECTORS - 1);
    expect(seen).not.toContain(SECTORS / 2);
    expect(count).toBeLessThan(SECTORS / 2);
    expect(COLUMNS % SECTORS).toBe(0);
  });
});

describe("the border", () => {
  const side = 65;
  const heights = Float32Array.from({ length: side * side }, (_, i) => {
    const [x, z] = [i % side, Math.floor(i / side)];
    return x + 100 * z;
  });
  const loop = borderLoop(heights, side, 2);
  const n = side - 1;
  it("goes round the edge clockwise from the north west corner", () => {
    expect(loop.length).toBe(4 * n * 4);
    expect(loop[0]).toBe(0);
    expect(loop[n * 4]).toBe(n);
    expect(loop[2 * n * 4]).toBe(n + 100 * n);
    expect(loop[3 * n * 4]).toBe(100 * n);
  });
  it("knows the slope outwards", () => {
    expect(loop[(n / 2) * 4 + 2]).toBeCloseTo(-0.8, 1); // north edge: z falls outwards, clamped
  });
});

describe("the peaks", () => {
  it("go around the circle", () => {
    const out = resamplePeaks([100, 300], 8);
    expect([out[0], out[2], out[4], out[6]]).toEqual([100, 200, 300, 200]);
    expect([...resamplePeaks([7], 4)]).toEqual([7, 7, 7, 7]);
  });
});
