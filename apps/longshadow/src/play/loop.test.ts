import { Flag, Hour, Place } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import {
  holds,
  keyLabel,
  nearestPlace,
  padLabel,
  playedLabel,
  step,
  titleEye,
  yawToNeedle,
} from "./loop";

test("bindings read as what is printed on the key or pad", () => {
  expect(["KeyE", "Digit3", "ShiftLeft", "ControlRight", "Space"].map(keyLabel)).toEqual([
    "E",
    "3",
    "Shift",
    "Right Ctrl",
    "Space",
  ]);
  expect(["ArrowUp", "Mouse0", "Mouse2", "Escape"].map(keyLabel)).toEqual([
    "Up",
    "Left click",
    "Right click",
    "Esc",
  ]);
  expect(keyLabel(undefined)).toBe("-");
  expect([padLabel(0), padLabel(3), padLabel(9), padLabel(20), padLabel(undefined)]).toEqual([
    "A",
    "Y",
    "Start",
    "Button 20",
    "-",
  ]);
});

const flags = (i: number) => i === 3 || i === 5;

test("a condition holds only if everything it gives does", () => {
  expect(holds({}, flags, Hour.held, false)).toBe(true);
  expect(holds({ has: [3, 5], not: [4] }, flags, Hour.held, false)).toBe(true);
  expect(holds({ has: [3, 4] }, flags, Hour.held, false)).toBe(false);
  expect(holds({ not: [3] }, flags, Hour.held, false)).toBe(false);
  expect(holds({ any: [1, 5] }, flags, Hour.held, false)).toBe(true);
  expect(holds({ any: [1] }, flags, Hour.held, false)).toBe(false);
  expect(holds({ count: [[2, 4, 2]] }, flags, Hour.held, false)).toBe(true);
  expect(holds({ count: [[2, 4, 3]] }, flags, Hour.held, false)).toBe(false);
  expect(holds({ hours: [Hour.six] }, flags, Hour.held, false)).toBe(false);
  expect(holds({ lamp: false }, flags, Hour.held, false)).toBe(true);
  expect(holds({ lamp: true }, flags, Hour.held, false)).toBe(false);
});

test("a save is filed under the nearest place and reads its age in hours and minutes", () => {
  expect(nearestPlace(-415, 418)).toBe(Place.haverley);
  expect(nearestPlace(140, 800)).toBe(Place.saltreach);
  expect([playedLabel(20), playedLabel(125), playedLabel(3720)]).toEqual([
    "0 min",
    "2 min",
    "1 h 2 min",
  ]);
});

test("focus goes round", () => {
  expect([step(0, -1, 3), step(2, 1, 3), step(-1, 1, 3), step(-1, -1, 3)]).toEqual([2, 0, 0, 2]);
});

test("one looks towards the Needle, and the title drifts only if motion is welcome", () => {
  // South of it: north is yaw 0.
  expect(yawToNeedle(0, 500)).toBeCloseTo(0);
  // East of it: west is a quarter turn to the left.
  expect(yawToNeedle(500, 46)).toBeCloseTo(Math.PI / 2);
  const eye = new Float32Array(3);
  titleEye(eye, [10, 5, 0], [0, 0, 0], 100, true);
  expect([...eye]).toEqual([10, 5, 0]);
  titleEye(eye, [10, 5, 0], [0, 0, 0], 40, false);
  expect(Math.hypot(eye[0]!, eye[2]!)).toBeCloseTo(10);
  expect(eye[2]).not.toBe(0);
  expect(eye[1]).toBe(5);
  expect(Flag.HOURS).toBeGreaterThanOrEqual(0);
});
