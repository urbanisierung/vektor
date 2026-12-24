import { describe, expect, it } from "vite-plus/test";
import { type EngineContext, type MeshData, type Stats } from "../api";
import {
  createImpostors,
  fitParts,
  halfUp,
  mipCount,
  pickPictures,
  pictureBasis,
  sheetBytes,
} from "./impostor";

const points = (...p: [number, number, number][]): MeshData => ({
  vertices: new Float32Array(p.flatMap((v) => [...v, 0, 1, 0, 0, 0])),
  indices: new Uint32Array(),
});
const dot = (a: readonly number[], b: readonly number[]) =>
  a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const towards = (azimuth: number, elevation: number) => pictureBasis(azimuth, elevation).toward;

describe("pictures", () => {
  it("have a right-handed upright frame", () => {
    for (let a = 0; a < 8; a++) {
      for (let e = 0; e < 4; e++) {
        const { right, up, toward } = pictureBasis(a, e);
        expect(right[1]).toBeCloseTo(0);
        expect(up[1]).toBeGreaterThan(0);
        expect(dot(right, up)).toBeCloseTo(0);
        expect(dot(up, toward)).toBeCloseTo(0);
        // right x up = towards the viewer
        expect(right[1]! * up[2]! - right[2]! * up[1]!).toBeCloseTo(toward[0]!);
        expect(right[2]! * up[0]! - right[0]! * up[2]!).toBeCloseTo(toward[1]!);
      }
    }
    expect(towards(0, 0)).toEqual([0, 0, 1]);
    expect(towards(2, 0)[0]).toBeCloseTo(1);
  });

  it("picks the one a direction was taken from", () => {
    for (let a = 0; a < 8; a++) {
      for (let e = 0; e < 4; e++) {
        const p = pickPictures(towards(a, e));
        const azimuth = p.azimuth.weight < 0.5 ? p.azimuth.a : p.azimuth.b;
        const elevation = p.elevation.weight < 0.5 ? p.elevation.a : p.elevation.b;
        expect([azimuth, elevation]).toEqual([a, e]);
      }
    }
  });

  it("shares a direction between its neighbours, round the circle too", () => {
    const angle = (-10 * Math.PI) / 180;
    const rise = (32.5 * Math.PI) / 180;
    const p = pickPictures([
      Math.sin(angle) * Math.cos(rise),
      Math.sin(rise),
      Math.cos(angle) * Math.cos(rise),
    ]);
    expect([p.azimuth.a, p.azimuth.b]).toEqual([7, 0]);
    expect(p.azimuth.weight).toBeCloseTo(35 / 45);
    expect([p.elevation.a, p.elevation.b]).toEqual([1, 2]);
    expect(p.elevation.weight).toBeCloseTo(0.5);
    expect(pickPictures([0, 1, 0]).elevation.weight).toBe(1);
    expect(pickPictures([0, -1, 0]).elevation).toEqual({ a: 0, b: 1, weight: 0 });
  });
});

describe("fit", () => {
  it("is an upright cylinder around all parts", () => {
    const fit = fitParts([points([-1, 0, 0], [3, 2, 0]), points([1, 8, 2], [1, 8, -2])]);
    expect(fit.centre).toEqual([1, 4, 0]);
    expect(fit.radius).toBeCloseTo(2);
    expect(fit.height).toBe(4);
    expect(fit.sphere).toBeCloseTo(Math.hypot(2, 4));
    expect(halfUp(fit, 0)).toBeCloseTo(4);
    expect(halfUp(fit, Math.PI / 2)).toBeCloseTo(2);
  });
  it("refuses no parts", () => {
    expect(() => fitParts([])).toThrow();
  });
});

describe("memory", () => {
  it("mips stop at 4 px per cell", () => {
    expect(mipCount(128)).toBe(6);
    expect(mipCount(64)).toBe(5);
  });
  it("is two sheets of 8 x 4 cells with their mips", () => {
    const level0 = 1024 * 512 * 4 * 2;
    expect(sheetBytes("high")).toBeGreaterThan(level0 * 1.33);
    expect(sheetBytes("high")).toBeLessThan(level0 * 1.34);
    expect(sheetBytes("medium")).toBeCloseTo(sheetBytes("high") / 4, -4);
  });
});

it("creates nothing while there is no impostor", () => {
  const none = new Proxy({}, { get: () => expect.unreachable() });
  const impostors = createImpostors(
    { device: none as GPUDevice } as EngineContext,
    none as never,
    {} as Stats,
  );
  impostors.destroy();
});
