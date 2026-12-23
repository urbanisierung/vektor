import { Flag, Hour, UseKind } from "@vektor/longshadow-wasm";
import { describe, expect, test } from "vite-plus/test";
import {
  createEmbers,
  createNotices,
  flagNotice,
  outOfBreath,
  pickHour,
  project,
  ringSpot,
  shadowSketch,
  useLabel,
} from "./hud-state";

const camera = {
  position: new Float32Array([0, 0, 0]),
  target: new Float32Array([0, 0, -1]),
  fov: Math.PI / 2,
};

test("what the camera looks at is in the middle, up is up, behind is nowhere", () => {
  const out = new Float32Array(2);
  expect(project(out, camera, 800, 600, 0, 0, -5)).toBe(true);
  expect([...out]).toEqual([400, 300]);
  expect(project(out, camera, 800, 600, 5, 5, -5)).toBe(true);
  expect(out[0]).toBeCloseTo(700);
  expect(out[1]).toBeCloseTo(0);
  expect(project(out, camera, 800, 600, 0, 0, 5)).toBe(false);
});

const all = () => true;

const lengthAt = (h: number) => Math.hypot(shadowSketch(h, 0)!.x, shadowSketch(h, 0)!.y);

describe("hour ring", () => {
  test("six hours clockwise from the top", () => {
    expect(ringSpot(Hour.held)).toEqual([0, -1]);
    expect(ringSpot(Hour.noon)[1]).toBeCloseTo(1);
    expect(pickHour(0, -1, all)).toBe(Hour.held);
    expect(pickHour(0.9, -0.5, all)).toBe(Hour.six);
    expect(pickHour(0, 1, all)).toBe(Hour.noon);
    expect(pickHour(-0.9, -0.5, all)).toBe(Hour.midnight);
  });

  test("nothing near the middle or on an hour without its bell", () => {
    expect(pickHour(0.1, 0.1, all)).toBe(-1);
    expect(pickHour(0, 1, (h) => h === Hour.held)).toBe(-1);
  });

  test("the sketch of the shadow is seen from where she looks", () => {
    // Looking north at noon: the sun behind, shadows run ahead (up).
    const noon = shadowSketch(Hour.noon, 0)!;
    expect(noon.x).toBeCloseTo(0);
    expect(noon.y).toBeLessThan(0);
    // Facing west (yaw +90 degrees) north is to the right.
    expect(shadowSketch(Hour.noon, Math.PI / 2)!.x).toBeGreaterThan(0);
    expect(lengthAt(Hour.dusk)).toBeGreaterThan(lengthAt(Hour.noon));
    expect(shadowSketch(Hour.midnight, 0)).toBeUndefined();
  });
});

test("use has a label for every kind but none", () => {
  expect(useLabel(UseKind.none)).toBe("");
  for (const kind of Object.values(UseKind).slice(1)) expect(useLabel(kind)).not.toBe("");
});

test("flags that are worth a word", () => {
  expect(flagNotice(Flag.BELLS + Hour.nine)).toBe("The bell of the Glasswater rings");
  expect(flagNotice(Flag.HOURS + Hour.noon)).toBe("A new hour: noon");
  // Heliographs uncover nothing: the map is whole.
  expect(flagNotice(Flag.HELIOGRAPHS)).toBe("");
  expect(flagNotice(Flag.MINUTES + 3)).toBe("A lost minute");
  expect(flagNotice(Flag.LENS)).toBe("");
});

test("notices wait their turn", () => {
  const notices = createNotices(2);
  notices.push("a");
  notices.push("b");
  expect(notices.step(0)).toBe("a");
  expect(notices.step(1.9)).toBe("a");
  expect(notices.step(0.2)).toBe("b");
  expect(notices.step(2.1)).toBe("");
});

test("embers show while she is hurt, and a while after they change", () => {
  const embers = createEmbers(3);
  expect(embers.step(5, 0)).toBe(false);
  expect(embers.step(4, 0)).toBe(true);
  expect(embers.step(4, 10)).toBe(true);
  expect(embers.step(5, 0)).toBe(true);
  expect(embers.step(5, 4)).toBe(false);
  expect(embers.step(6, 0)).toBe(true);
  expect(embers.most).toBe(6);
});

test("the edge of the picture darkens in the last fifth of breath", () => {
  expect(outOfBreath(1)).toBe(false);
  expect(outOfBreath(0.2)).toBe(false);
  expect(outOfBreath(0.19)).toBe(true);
});
