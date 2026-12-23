import { describe, expect, it } from "vite-plus/test";
import { dot, sub, type V3 } from "@vektor/shell";
import { fuselage, NOSE, noWindows, sideAt, TAIL, wing } from "./kite/shape";
import { airfoil, beyond, curve, polygon, Skin, steps, type Surface, within } from "./shape";

const flat: Surface = (s, t) => [s, t, 0];
/** Area, and how far the normals differ from the faces at worst (cosine). */
function check(skin: Skin): { area: number; worst: number } {
  const { vertices, indices } = skin.build();
  const p = (i: number): V3 => [vertices[i * 8]!, vertices[i * 8 + 1]!, vertices[i * 8 + 2]!];
  const n = (i: number): V3 => [vertices[i * 8 + 3]!, vertices[i * 8 + 4]!, vertices[i * 8 + 5]!];
  let area = 0;
  let worst = 1;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    const [u, v] = [sub(p(b), p(a)), sub(p(c), p(a))];
    const x: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...x);
    area += l / 2;
    if (l > 1e-6) worst = Math.min(worst, dot(x, n(a)) / l);
  }
  return { area, worst };
}

describe("shape", () => {
  it("cuts along a line whatever the net is", () => {
    const hole = polygon(
      [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.75, 0.75],
        [0.25, 0.75],
      ],
      0.1,
    );
    const cut = ([x, y]: V3): number => hole(x, y);
    const whole = 0.25 - (4 - Math.PI) * 0.01;
    const net = steps(0, 1, 40);
    expect(check(new Skin().patch(flat, net, net, { keep: [cut] })).area).toBeCloseTo(1 - whole, 3);
    expect(check(new Skin().patch(flat, net, net, { keep: [within(cut)] })).area).toBeCloseTo(
      whole,
      3,
    );
    expect(cut([0.5, 0.2, 0])).toBeCloseTo(0.05);
    expect(beyond(cut, 0.02)([0.5, 0.2, 0])).toBeCloseTo(0.03);
  });

  it("turns fronts outwards, mirrored and inwards too", () => {
    const hull = new Skin().patch(fuselage, steps(NOSE, TAIL, 60), steps(0, 1, 48), {
      keep: noWindows,
    });
    expect(check(hull).worst).toBeGreaterThan(0.6);
    const { vertices } = hull.build();
    // The rightmost vertex looks right.
    let best = 0;
    for (let i = 0; i < vertices.length; i += 8) if (vertices[i]! > vertices[best]!) best = i;
    expect(vertices[best + 3]).toBeGreaterThan(0.9);
    const wings = new Skin().patch(wing, steps(0, 5, 10), steps(0, 1, 30)).mirrored();
    expect(check(wings).worst).toBeGreaterThan(0.6);
    expect(
      check(new Skin().patch(wing, steps(0, 5, 10), steps(0, 1, 30), { inward: true })).worst,
    ).toBeGreaterThan(0.6);
  });

  it("knows where the side of the fuselage is", () => {
    const [x, y, z] = fuselage(0.3, 0.7);
    expect(sideAt(z, y)).toBeCloseTo(x, 5);
  });

  it("goes through the numbers it was given and never beyond them", () => {
    const at = curve([
      [0, 1],
      [1, 2],
      [2, 2],
      [3, 0],
    ]);
    expect([0, 1, 2, 3].map((v) => at(v)[0])).toEqual([1, 2, 2, 0]);
    for (const v of steps(0, 3, 50)) expect(at(v)[0]).toBeLessThanOrEqual(2);
    expect(airfoil(0.5, 0.12, 0.02)[0]).toBe(0);
  });
});
