import { expect, test } from "vite-plus/test";
import { stops } from "../art/hang";
import { roomIndex, YAW } from "../plan";
import { aimed } from "./aim";
import { createCloser, flat, nearest, whole } from "./closer";
import { createHunt, DETAILS, LOOK } from "./hunt";

const all = stops();
const of = (id: string) => all.find((s) => s.work.id === id)!;

test("every work can be aimed at from in front of it", () => {
  for (const s of all) {
    if (s.work.id === "bierstadt") continue;
    const d = Math.max(1.2, s.half[0] * 1.5);
    const x = s.at[0] + Math.sin(s.yaw) * d;
    const z = s.at[2] + Math.cos(s.yaw) * d;
    expect(aimed(all, s.room, x, z, s.yaw)?.work.id, s.work.id).toBe(s.work.id);
    // Not with the back to it.
    expect(aimed([s], s.room, x, z, s.yaw + Math.PI)).toBeNull();
  }
});

test("the whole work fits on the screen, and the camera returns to the head", () => {
  const s = of("moran-canyon");
  expect(whole(s.half, 1.1, 0.6)).toBeGreaterThan(whole(s.half, 1.1, 16 / 9));
  const closer = createCloser();
  closer.to(s, 1.1, 16 / 9, 900);
  const [eye, at] = [new Float32Array([-15, 1.65, -12]), new Float32Array([-15, 1.65, -13])];
  for (let i = 0; i < 90; i++) {
    eye.set([-15, 1.65, -12]);
    at.set([-15, 1.65, -13]);
    closer.apply(1 / 60, eye, at);
  }
  // In front of the western wall, looking west.
  expect(eye[0]).toBeGreaterThan(s.at[0] + 1);
  expect(at[0]! - eye[0]!).toBeLessThan(-0.95);
  closer.zoom(100);
  closer.pan(10, 10, 1.1);
  for (let i = 0; i < 200; i++) closer.apply(1 / 60, eye, at);
  expect(closer.u).toBeCloseTo(1, 2);
  expect(closer.v).toBeCloseTo(1, 2);
  closer.leave();
  for (let i = 0; i < 90; i++) closer.apply(1 / 60, eye, at);
  expect(closer.busy).toBe(false);
});

test("sculptures are walked around", () => {
  expect(flat(of("washington"))).toBe(false);
  expect(flat(of("fuji"))).toBe(true);
  expect(YAW.w).toBeGreaterThan(0);
  expect(of("washington").room).toBe(roomIndex("hall"));
});

test("a detail is found by looking at it closely for a moment", () => {
  const hunt = createHunt([1, 99]);
  expect([...hunt.found]).toEqual([1]);
  const d = DETAILS[0]!;
  expect(hunt.look(LOOK, d.work, d.u, d.v, 0.5, 1.3)).toBe(-1); // too far away
  expect(hunt.look(0.1, d.work, d.u, d.v, 0.2, 1.3)).toBe(-1);
  expect(hunt.look(LOOK, d.work, d.u, d.v, 0.2, 1.3)).toBe(0);
  expect(hunt.look(LOOK, d.work, d.u, d.v, 0.2, 1.3)).toBe(-1);
  for (const { work } of DETAILS) expect(of(work)).toBeDefined();
});

test("it knows which part one sees, and how near there is more to see", () => {
  const s = of("chanler");
  const closer = createCloser();
  expect(closer.view(1.1, 2.5, 528)).toBeNull();
  closer.to(s, 1.1, 2.5, 528);
  const view = closer.view(1.1, 2.5, 528)!;
  expect([view.id, ...view.window]).toEqual(["chanler", 0, 0, 1, 1]);
  closer.zoom(100);
  closer.pan(-10, 0, 1.1);
  closer.view(1.1, 2.5, 528);
  expect(view.window[0]).toBe(0);
  expect(view.window[1]).toBeGreaterThan(0.3);
  expect(view.window[3]).toBeLessThan(0.7);
  // A pixel of the scan is never larger than one and a half of the screen, or one is as near as one may.
  for (const stop of all.filter(flat))
    for (const pixels of [528, 1440]) expect(nearest(stop, 1.1, pixels)).toBeGreaterThan(0.09);
  closer.leave();
  expect(closer.view(1.1, 2.5, 528)).toBeNull();
});
