import { expect, test } from "vite-plus/test";
import { Gait, type Motion } from "./gait";

const motion = (): Motion => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  nx: 0,
  ny: 1,
  nz: 0,
});
const flat = () => 0;

for (const speed of [0.8, 1.4, 3, 4.6, 7.4])
  test(`at ${speed} m/s no standing foot moves, and both come along`, () => {
    const gait = new Gait();
    const m = motion();
    gait.reset(m, flat);
    m.vz = -speed;
    let steps = 0;
    let both = 0;
    let far = 0;
    for (let i = 0; i < 600; i++) {
      const before = gait.feet.map((f) => ({ ...f }));
      m.z += m.vz / 60;
      gait.update(1 / 60, m, flat);
      gait.feet.forEach((f, side) => {
        const was = before[side]!;
        if (was.t < 0 && f.t < 0) expect([f.x, f.z]).toEqual([was.x, was.z]);
        if (was.t >= 0 && f.t < 0) steps++;
        if (i > 60 && f.t < 0) far = Math.max(far, Math.abs(f.z - m.z));
      });
      if (gait.feet.every((f) => f.t >= 0)) both++;
    }
    expect(steps).toBeGreaterThan(10);
    expect(far).toBeLessThan(0.85);
    // Only runners fly.
    if (speed < 2) expect(both).toBe(0);
    if (speed > 4) expect(both).toBeGreaterThan(60);
  });

test("whoever stops brings the feet together and then stands still", () => {
  const gait = new Gait();
  const m = motion();
  gait.reset(m, flat);
  m.vx = 4;
  for (let i = 0; i < 90; i++) {
    m.x += m.vx / 60;
    gait.update(1 / 60, m, flat);
  }
  m.vx = 0;
  for (let i = 0; i < 90; i++) gait.update(1 / 60, m, flat);
  for (const f of gait.feet) {
    expect(f.t).toBeLessThan(0);
    expect(Math.hypot(f.x - m.x, f.z - m.z)).toBeLessThan(0.25);
  }
});

test("turning on the spot takes steps", () => {
  const gait = new Gait();
  const m = motion();
  gait.reset(m, flat);
  for (let i = 0; i < 120; i++) {
    m.yaw += 0.02;
    gait.update(1 / 60, m, flat);
  }
  for (let i = 0; i < 60; i++) gait.update(1 / 60, m, flat);
  for (const f of gait.feet) expect(Math.abs(f.yaw - m.yaw)).toBeLessThan(0.6);
});
