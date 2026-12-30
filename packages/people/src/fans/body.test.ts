import { FAN_POSE_FLOATS, FAN_TYPES, FAN_VERTEX_BYTES } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { sewBodies } from "./body";
import { packPoses, PICTURED, POSES, poseIndex } from "./poses";

const bodies = sewBodies();
test("near ones have 1500 to 2450 triangles, others at most 460", () => {
  expect(bodies).toHaveLength(2 * FAN_TYPES);
  const counts = bodies.map((b) => b.indices.length / 3);
  for (const n of counts.slice(0, FAN_TYPES)) {
    expect(n).toBeGreaterThan(1500);
    expect(n).toBeLessThan(2450);
  }
  for (const n of counts.slice(FAN_TYPES)) expect(n).toBeLessThanOrEqual(460);
});

test("faces look out of the body", () => {
  for (const { vertices, indices } of bodies) {
    const f = new Float32Array(vertices.buffer);
    const signed = new Int8Array(vertices.buffer);
    const w = FAN_VERTEX_BYTES / 4;
    let wrong = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [...indices.subarray(i, i + 3)].map((k) => k * w) as [
        number,
        number,
        number,
      ];
      const e = (p: number, q: number, o: number): number => f[p + o]! - f[q + o]!;
      const n = [
        e(b, a, 1) * e(c, a, 2) - e(b, a, 2) * e(c, a, 1),
        e(b, a, 2) * e(c, a, 0) - e(b, a, 0) * e(c, a, 2),
        e(b, a, 0) * e(c, a, 1) - e(b, a, 1) * e(c, a, 0),
      ];
      const dot = n.reduce((sum, v, o) => sum + v * signed[a * 4 + 12 + o]!, 0);
      if (dot < 0) wrong++;
    }
    expect(wrong).toBeLessThan(indices.length / 3 / 20);
  }
});

test("poses are numbers, those with pictures come first", () => {
  const packed = packPoses();
  expect(packed.length).toBe(Object.keys(POSES).length * FAN_POSE_FLOATS);
  expect(packed.every(Number.isFinite)).toBe(true);
  expect(poseIndex("crossed")).toBe(PICTURED);
});
