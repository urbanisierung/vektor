// @vitest-environment happy-dom
import { expect, test } from "vite-plus/test";
import { createTouch, drag, fovFor, keepTouch } from "./touch";

test("upright sees more from top to bottom, everything else as before", () => {
  expect(fovFor(874 / 352, true)).toBe(1.2);
  expect(fovFor(0.5, false)).toBe(1.2);
  const fov = fovFor(402 / 874, true);
  expect(2 * Math.atan(Math.tan(fov / 2) * (402 / 874))).toBeCloseTo(0.95);
  expect(fovFor(0.3, true)).toBe(1.9);
});

test("a drag turns the view once", () => {
  const look = { yaw: 0, pitch: 0, sensitivity: 0.002, invert: false };
  const pad = { lookX: 100, lookY: -50 };
  drag(look, pad);
  expect(look.yaw).toBeCloseTo(-0.5);
  expect(look.pitch).toBeCloseTo(0.25);
  expect(pad).toEqual({ lookX: 0, lookY: 0 });
  drag(Object.assign(look, { invert: true, pitch: 0 }), { lookX: 0, lookY: -5000 });
  expect(look.pitch).toBe(-1.54);
});

test("typing on the keyboard of the screen does not end touch mode", () => {
  const classes = new Set(["touching"]);
  const root = { classList: { contains: (c: string) => classes.has(c) } };
  let field = true;
  const win = Object.assign(new EventTarget(), { closest: () => (field ? win : null) });
  let restored = 0;
  keepTouch(
    root,
    win,
    () => {
      // What the shell's pad does on every key.
      win.addEventListener("keydown", () => classes.delete("touching"));
    },
    () => void restored++,
  );
  win.dispatchEvent(new Event("keydown"));
  expect(restored).toBe(1);
  classes.add("touching");
  field = false;
  win.dispatchEvent(new Event("keydown"));
  expect(restored).toBe(1);
});

test("Use is there only when there is something to use", () => {
  const root = document.createElement("div");
  document.body.append(root);
  const run = { use() {}, phone() {}, book() {}, map() {}, menu() {} };
  const touch = createTouch(root, run);
  const use = root.querySelector<HTMLElement>(".pad-hold.do-use")!;
  touch.sync(false, null, false, false);
  expect(use.hidden).toBe(true);
  touch.sync(false, null, true, false);
  expect(use.hidden).toBe(false);
  touch.pad.destroy();
  root.remove();
});
