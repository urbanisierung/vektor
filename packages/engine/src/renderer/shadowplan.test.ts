import { describe, expect, it } from "vite-plus/test";
import { LightKind } from "../api";
import { addLight, createLights } from "../lights";
import { mat4 } from "../math";
import {
  basisFor,
  chooseFaceSize,
  createDrawn,
  createMotion,
  createSelection,
  createTileAllocator,
  cubeScale,
  cullMatrix,
  faceOf,
  isCube,
  project,
} from "./shadowplan";

const directions = [
  [1, 0.2, -0.3],
  [-1, 0.9, 0.4],
  [0.1, 1, 0.2],
  [0.3, -1, -0.9],
  [-0.2, 0.3, 1],
  [0.5, -0.5, -1],
] as const;

describe("faces", () => {
  it("picks the major axis", () => {
    expect(directions.map(([x, y, z]) => faceOf(x, y, z))).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("keeps handedness, so that front-face culling means the same on every face", () => {
    const b = new Float32Array(9);
    for (const d of [...Array(6).keys()].map((f) => ({ face: f }))) {
      basisFor(b, d.face);
      const [rx, ry, rz, ux, uy, uz, fx, fy, fz] = b as unknown as number[];
      const cross = [ry! * uz! - rz! * uy!, rz! * ux! - rx! * uz!, rx! * uy! - ry! * ux!];
      expect(cross.map((v) => v + 0)).toEqual([-fx!, -fy!, -fz!].map((v) => v + 0));
    }
  });

  it("culls and draws with the projection the shader looks up", () => {
    const b = new Float32Array(9);
    const m = mat4();
    const eye = [3, 2, -1];
    const scale = cubeScale(64);
    for (const d of directions) {
      basisFor(b, faceOf(d[0], d[1], d[2]));
      cullMatrix(m, eye, b, scale, 0.1, 20);
      const p = eye.map((v, i) => v + d[i]! * 4);
      const clip = [0, 1, 2, 3].map(
        (r) => m[r]! * p[0]! + m[r + 4]! * p[1]! + m[r + 8]! * p[2]! + m[r + 12]!,
      );
      const [u, v] = project(b, scale, [d[0] * 4, d[1] * 4, d[2] * 4]);
      expect(0.5 + (0.5 * clip[0]!) / clip[3]!).toBeCloseTo(u!, 5);
      expect(0.5 - (0.5 * clip[1]!) / clip[3]!).toBeCloseTo(v!, 5);
      expect(clip[2]!).toBeGreaterThan(0);
      expect(clip[2]!).toBeLessThan(clip[3]!);
    }
  });

  it("gives wide spots a cube", () => {
    expect(isCube(LightKind.spot, Math.cos(1.45))).toBe(true);
    expect(isCube(LightKind.spot, Math.cos(1.05))).toBe(false);
    expect(isCube(LightKind.tube, 0.7)).toBe(true);
    expect(isCube(LightKind.point, 0.7)).toBe(true);
  });
});

describe("tiles", () => {
  it("packs without overlap and reuses what is freed", () => {
    const a = createTileAllocator(4);
    const big = a.alloc(2);
    const small = Array.from({ length: 12 }, () => a.alloc(1));
    expect(new Set([big, ...small]).size).toBe(13);
    expect(a.alloc(1)).toBe(-1);
    a.free(big, 2);
    expect(a.alloc(2)).toBe(big);
  });

  it("picks the largest face size that holds every map", () => {
    // 190 cubes and 10 spots: 1180 face tiles.
    expect(chooseFaceSize(4096, 190, 10)).toBe(64);
    expect(chooseFaceSize(8192, 190, 10)).toBe(128);
    expect(chooseFaceSize(4096, 2, 0)).toBe(128);
  });
});

const lamp = {
  kind: LightKind.point,
  position: [0, 2, 0],
  direction: [0, -1, 0],
  color: [1, 1, 1],
  range: 10,
} as const;

describe("motion", () => {
  it("needs two changes in a row, and a while at rest to end", () => {
    const lights = createLights();
    addLight(lights, lamp);
    const motion = createMotion();
    const step = (x: number): number => {
      lights.data[0] = x;
      motion.update(lights);
      return motion.moving[0]!;
    };
    expect(step(0)).toBe(0);
    expect(step(1)).toBe(0);
    expect(step(1)).toBe(0);
    expect(step(2)).toBe(0);
    expect(step(3)).toBe(1);
    for (let i = 0; i < 29; i++) expect(step(3)).toBe(1);
    expect(step(3)).toBe(0);
  });
});

describe("selection", () => {
  const eye = [0, 2, 0];
  const at = [0, 2, -1];
  const near = { ...lamp, position: [0, 2, -5] } as const;

  it("takes flagged lights first and fills up with tubes", () => {
    const lights = createLights();
    addLight(lights, near);
    addLight(lights, { ...near, kind: LightKind.tube });
    addLight(lights, { ...near, position: [0, 2, -20], castsShadow: true });
    addLight(lights, { ...near, position: [0, 2, -6], castsShadow: true, color: [0, 0, 0] });
    const s = createSelection(24);
    s.update(lights, eye, at);
    expect([...s.chosen.subarray(0, s.count)]).toEqual([2, 1]);
  });

  it("does not swap for a light that is only a little better", () => {
    const lights = createLights();
    addLight(lights, { ...near, castsShadow: true });
    addLight(lights, { ...near, castsShadow: true, color: [0.9, 0.9, 0.9] });
    const s = createSelection(1);
    s.update(lights, eye, at);
    expect(s.chosen[0]).toBe(0);
    lights.data.set([1.1, 1.1, 1.1], 16 + 4);
    s.update(lights, eye, at);
    expect(s.chosen[0]).toBe(0);
    lights.data.set([2, 2, 2], 16 + 4);
    s.update(lights, eye, at);
    expect(s.chosen[0]).toBe(1);
  });
});

function downLamp() {
  const lights = createLights();
  addLight(lights, {
    kind: LightKind.spot,
    position: [3, 2, 1],
    direction: [0, -1, 0],
    color: [1, 1, 1],
    range: 6,
  });
  return lights;
}

/** 600 frames of a light that `shift` moves; the redraws it takes. */
const redraws = (shift: (data: Float32Array, frame: number) => void): number => {
  const lights = downLamp();
  const drawn = createDrawn();
  drawn.record(lights, 0);
  let count = 0;
  for (let frame = 0; frame < 600; frame++) {
    shift(lights.data, frame);
    if (!drawn.changed(lights, 0)) continue;
    drawn.record(lights, 0);
    count++;
  }
  return count;
};

describe("createDrawn", () => {
  it("ignores sub-millimetre jitter", () => {
    expect(redraws((d, frame) => (d[0] = 3 + 4e-4 * Math.sin(frame * 7)))).toBe(0);
  });

  it("notices a drift too slow to show from one frame to the next", () => {
    expect(redraws((d) => (d[1] = d[1]! + 1e-4))).toBeGreaterThan(10);
  });

  it("notices a change of range, direction or shape", () => {
    for (const i of [3, 8, 11]) {
      const lights = downLamp();
      const drawn = createDrawn();
      drawn.record(lights, 0);
      lights.data[i] = lights.data[i]! + 0.1;
      expect(drawn.changed(lights, 0)).toBe(true);
    }
  });
});
