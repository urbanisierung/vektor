import { expect, test } from "vite-plus/test";
import { STATIONS } from "../building/plan";
import { Glide, stationAt } from "./stations";

const eyeAt = (s: (typeof STATIONS)[number]): Float32Array =>
  new Float32Array([s.spot.at[0], s.spot.at[1] + 1.65, s.spot.at[2]]);

test("who stands at a screen and looks at it can use it", () => {
  for (const s of STATIONS) {
    const eye = eyeAt(s);
    expect(stationAt(eye, s.spot.yaw, -0.3)).toBe(s);
    expect(stationAt(eye, s.spot.yaw + Math.PI, 0)).toBeNull();
    // Behind it, looking back at it.
    const behind = eye.map((v, i) => (i === 1 ? v : 2 * s.screen[i]! - v));
    expect(stationAt(behind, s.spot.yaw + Math.PI, -0.3)).toBeNull();
  }
});

test("the camera glides to the screen and back to the eye", () => {
  const s = STATIONS[0]!;
  const glide = new Glide();
  const eye = eyeAt(s);
  const target = new Float32Array([eye[0]!, eye[1]!, eye[2]! - 1]);
  const look = (dt: number): Float32Array => {
    const position = eye.slice();
    glide.update(dt, position, target.slice());
    return position;
  };
  expect(look(1)).toEqual(eye);
  glide.to(s);
  look(0.1);
  expect(glide.there).toBe(false);
  const close = look(1);
  expect(glide.there).toBe(true);
  expect(Math.hypot(...s.screen.map((v, i) => v - close[i]!))).toBeCloseTo(0.62);
  glide.back();
  expect(look(2)).toEqual(eye);
});
