import { expect, test } from "vite-plus/test";
import { isTap, press, rayThrough, watchTaps } from "./tap";

const event = (type: string, props: object) => Object.assign(new Event(type), props);
const finger = (type: string, x: number, y: number, pointerType = "touch") =>
  event(type, { pointerId: 1, clientX: x, clientY: y, pointerType });

test("a short still touch is a tap", () => {
  expect(isTap(3, 120)).toBe(true);
  expect(isTap(12, 120)).toBe(false);
  expect(isTap(3, 400)).toBe(false);
});

test("the ray through a point of the picture", () => {
  const eye = [0, 0, 0];
  const ahead = [0, 0, -1];
  const out = [0, 0, 0];
  const fov = Math.PI / 2;
  rayThrough(400, 200, 800, 400, fov, eye, ahead, out);
  expect(out).toEqual([0, 0, -1]);
  // The right edge of a 2:1 picture, 90 degrees high: two to the side for one ahead.
  rayThrough(800, 200, 800, 400, fov, eye, ahead, out);
  expect(out[0]! / -out[2]!).toBeCloseTo(2);
  rayThrough(400, 0, 800, 400, fov, eye, ahead, out);
  expect(out[1]! / -out[2]!).toBeCloseTo(1);
  // Looking east: the right of the picture is south.
  rayThrough(800, 200, 800, 400, fov, eye, [1, 0, 0], out);
  expect(out[2]!).toBeGreaterThan(0);
});

test("taps on the world are told, drags, long touches, mice and buttons are not", () => {
  const win = new EventTarget();
  const taps: number[][] = [];
  let now = 0;
  let world = true;
  watchTaps(
    win,
    () => world,
    (x, y) => void taps.push([x, y]),
    () => now,
  );
  const touch = (moves: number[], ms = 100, pointerType = "touch") => {
    win.dispatchEvent(finger("pointerdown", 10, 10, pointerType));
    for (const x of moves) win.dispatchEvent(finger("pointermove", x, 10, pointerType));
    now += ms;
    win.dispatchEvent(finger("pointerup", 10, 10, pointerType));
  };
  touch([12]);
  touch([40, 10]);
  touch([], 500);
  touch([], 100, "mouse");
  world = false;
  touch([]);
  expect(taps).toEqual([[10, 10]]);
});

test("a button works with a second finger, and once", () => {
  const button = new EventTarget();
  let runs = 0;
  press(button, () => runs++);
  button.dispatchEvent(event("pointerup", { pointerType: "touch" }));
  button.dispatchEvent(event("click", {}));
  expect(runs).toBe(1);
  button.dispatchEvent(event("pointerup", { pointerType: "mouse" }));
  expect(runs).toBe(1);
});

test("a click from a key or a mouse still works", () => {
  const button = new EventTarget();
  let runs = 0;
  press(button, () => runs++);
  button.dispatchEvent(event("click", {}));
  expect(runs).toBe(1);
});
