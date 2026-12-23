import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "./cull";
import { clipBelow, steepest } from "./mirror";
import { floorInView, mirrorMatrix } from "./sight";

type Vec = [number, number, number];
const FOV = 1;
const ASPECT = 16 / 9;
const HEIGHT = 0.5;

const project = (m: ArrayLike<number>, [x, y, z]: Vec): Vec => {
  const row = (r: number): number => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!;
  return [row(0) / row(3), row(1) / row(3), row(2) / row(3)];
};
const eye: Vec = [1, 2, 6];
const looking = (target: Vec, roll = 0) => {
  const view = lookAt(mat4(), eye, target, roll);
  return { view, viewProj: multiply(mat4(), perspective(mat4(), FOV, ASPECT, 0.1), view) };
};

describe("mirror image", () => {
  const { view, viewProj } = looking([0, 1, 0], 0.2);
  const mirrored = clipBelow(
    mirrorMatrix(mat4(), viewProj, HEIGHT),
    HEIGHT,
    steepest(view, FOV, ASPECT),
  );

  it("meets the floor where the camera sees it", () => {
    const at: Vec = [0.3, HEIGHT, -2];
    const [x, y, depth] = project(mirrored, at);
    const [wantedX, wantedY] = project(viewProj, at);
    expect(x).toBeCloseTo(wantedX, 5);
    expect(y).toBeCloseTo(wantedY, 5);
    expect(depth).toBeCloseTo(1, 5);
  });

  it("shows a thing where its image under the floor would be", () => {
    const [x, y] = project(mirrored, [0.3, HEIGHT + 1.2, -2]);
    const [wantedX, wantedY] = project(viewProj, [0.3, HEIGHT - 1.2, -2]);
    expect(x).toBeCloseTo(wantedX, 5);
    expect(y).toBeCloseTo(wantedY, 5);
  });

  it("clips below the floor and keeps the order and range of depth above it", () => {
    expect(project(mirrored, [0, HEIGHT - 0.1, -2])[2]).toBeGreaterThan(1);
    // Along one ray from the camera's image, further is less, down to the corners of the view.
    for (const [cx, cy] of [
      [0, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const) {
      let last = Infinity;
      for (const w of [4, 10, 40, 1000]) {
        const across = Math.tan(FOV / 2) * w;
        // Out of view space, then up from under the floor.
        const v = [cx * across * ASPECT, cy * across, -w];
        const p = [0, 1, 2].map(
          (i) =>
            eye[i]! + view[i * 4]! * v[0]! + view[i * 4 + 1]! * v[1]! + view[i * 4 + 2]! * v[2]!,
        ) as Vec;
        p[1] = 2 * HEIGHT - p[1];
        if (p[1] < HEIGHT) continue;
        const [x, y, depth] = project(mirrored, p);
        expect(Math.hypot(x - cx, y - cy)).toBeLessThan(1e-3);
        expect(depth).toBeGreaterThanOrEqual(-1e-6);
        expect(depth).toBeLessThan(last);
        last = depth;
      }
    }
  });
});

describe("floorInView", () => {
  const floor = { height: 0, min: [-3, -3], max: [3, 3] } as const;
  const sees = (target: Vec): boolean => {
    const planes = new Float32Array(24);
    frustumPlanes(planes, 0, looking(target).viewProj);
    return floorInView(planes, floor);
  };
  it("is false behind the camera and above the view", () => {
    expect(sees([0, 0, 0])).toBe(true);
    expect(sees([1, 2, 20])).toBe(false);
    expect(sees([1, 12, 0])).toBe(false);
  });
});
