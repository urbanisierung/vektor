import { describe, expect, it } from "vite-plus/test";
import { createRig, In, steer, take, write, type FreeAir } from "./rig";
import { createShot } from "./types";

const air: FreeAir = { floor: (x) => (x > 50 ? 8 : 0), reach: 500, high: 100 };

const shotOf = (eye: number[], at: number[], fov = 0.6) => {
  const shot = createShot();
  shot.eye.set(eye);
  shot.at.set(at);
  shot.fov = fov;
  return shot;
};

const close = (a: ArrayLike<number>, b: ArrayLike<number>, digits = 3) => {
  for (let i = 0; i < a.length; i++) expect(a[i]).toBeCloseTo(b[i]!, digits);
};

/** The camera after holding `input` for two seconds at `fps`. */
const held = (fps: number, set: (input: Float32Array) => void) => {
  const rig = createRig();
  take(rig, shotOf([0, 20, 0], [0, 20, -10]), air);
  const input = new Float32Array(In.size);
  for (let i = 0; i < 2 * fps; i++) {
    set(input);
    steer(rig, input, air, 1 / fps);
  }
  const out = createShot();
  write(rig, out);
  return out;
};

const set = (fps: number) => (input: Float32Array) => {
  input[In.forward] = 1;
  input[In.turn] = 0.3 / fps;
};

describe("free camera", () => {
  it("takes over a shot and shows the same picture", () => {
    const from = shotOf([3, 4, 5], [13, 2, -5], 0.3);
    from.roll = 0.1;
    from.focus = 12;
    from.aperture = 0.05;
    const rig = createRig();
    take(rig, from, air);
    const out = createShot();
    write(rig, out);
    close(out.eye, from.eye);
    close(out.at, from.at);
    expect(out.fov).toBeCloseTo(0.3);
    expect(out.roll).toBeCloseTo(0.1);
    expect([out.focus, Math.round(out.aperture * 100)]).toEqual([12, 5]);
  });

  it("comes in along the view from outside, with a wider lens", () => {
    const rig = createRig();
    take(rig, shotOf([0, 180, 0], [0, 20, -160], 0.1), air);
    const out = createShot();
    write(rig, out);
    close(out.eye, [0, 100, -80], 2);
    close(out.at, [0, 20, -160], 2);
    expect(Math.tan(out.fov / 2)).toBeCloseTo(Math.tan(0.05) * 2);
  });

  it("stays over the ground, under the roof and within reach", () => {
    const rig = createRig();
    take(rig, shotOf([60, 1, 0], [60, 1, -10]), air);
    const out = createShot();
    write(rig, out);
    expect(out.eye[1]).toBeCloseTo(8.3);
    const input = new Float32Array(In.size);
    input[In.rise] = 1000;
    input[In.slide] = 1000;
    for (let i = 0; i < 300; i++) steer(rig, input, air, 1 / 60);
    write(rig, out);
    expect(out.eye[1]).toBeCloseTo(100);
    expect(Math.hypot(out.eye[0]!, out.eye[2]!)).toBeCloseTo(500, 1);
  });

  it("moves the same at any frame rate", () => {
    const slow = held(30, set(30));
    const fast = held(144, set(144));
    const went = Math.hypot(fast.eye[0]!, fast.eye[2]!);
    expect(went).toBeGreaterThan(15);
    expect(Math.hypot(slow.eye[0]! - fast.eye[0]!, slow.eye[2]! - fast.eye[2]!)).toBeLessThan(
      0.02 * went,
    );
  });
});
