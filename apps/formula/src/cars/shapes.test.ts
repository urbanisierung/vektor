import type { MeshData } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { body, type Level, mirrorGlass, numbers } from "./body";
import { forearm, hand, helmet, steeringWheel, torso } from "./driver";
import { frontFlaps, frontHalf, rearFlap } from "./front";
import { split } from "./mesh";
import { arms, cover, disc, duct, mark, mirrored, rim, tyre } from "./wheel";

const count = (...meshes: MeshData[]): number =>
  meshes.reduce((n, m) => n + m.indices.length / 3, 0);
/** Volume that the surface encloses: positive when its faces look outwards. */
const volume = ({ vertices: v, indices }: MeshData): number => {
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]! * 8, indices[i + 1]! * 8, indices[i + 2]! * 8];
    sum +=
      v[a]! * (v[b + 1]! * v[c + 2]! - v[b + 2]! * v[c + 1]!) -
      v[a + 1]! * (v[b]! * v[c + 2]! - v[b + 2]! * v[c]!) +
      v[a + 2]! * (v[b]! * v[c + 1]! - v[b + 1]! * v[c]!);
  }
  return sum / 6;
};
/** Triangles whose normals look the other way than their corners' order says. */
const twisted = ({ vertices: v, indices }: MeshData): number => {
  let bad = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const at = [0, 1, 2].map((k) => indices[i + k]! * 8) as [number, number, number];
    const e = [0, 1, 2].map((k) => v[at[1] + k]! - v[at[0] + k]!);
    const f = [0, 1, 2].map((k) => v[at[2] + k]! - v[at[0] + k]!);
    const n = [
      e[1]! * f[2]! - e[2]! * f[1]!,
      e[2]! * f[0]! - e[0]! * f[2]!,
      e[0]! * f[1]! - e[1]! * f[0]!,
    ];
    const m = [3, 4, 5].map((k) => at.reduce((s, o) => s + v[o + k]!, 0));
    if (Math.hypot(...n) > 1e-7 && n[0]! * m[0]! + n[1]! * m[1]! + n[2]! * m[2]! < 0) bad++;
  }
  return bad;
};
export function whole(level: Level): number {
  const b = body(level);
  const parts: MeshData[] = [b.paint, b.carbon, b.matte, b.metal, rearFlap(level)].map((s) =>
    s.build(),
  );
  for (const side of [-1, 1]) {
    const f = frontHalf(side, level);
    parts.push(f.paint.build(), f.carbon.build(), frontFlaps(side, level).build());
  }
  const t = tyre(level);
  const wheel = [
    t.side,
    t.tread,
    rim(level),
    cover(level, true),
    mark({ strokes: 4, cover: 0.6, band: [0.296, 0.318] }, true, level),
  ];
  if (level < 2) wheel.push(duct(level, true));
  for (let w = 0; w < 4; w++)
    parts.push(...wheel.map((s) => s.build()), arms(w < 2, level).build());
  const h = helmet("helmetA", level);
  parts.push(h.paint.build(), h.visor.build());
  if (level < 2) {
    const [s, o] = [steeringWheel(level), torso(level)];
    parts.push(
      numbers("numberA", level).build(),
      o.suit.build(),
      s.shell.build(),
      s.grip.build(),
      ...s.knobs.map((k) => k.build()),
    );
    for (const _ of [0, 1]) parts.push(hand(level).build(), forearm(level).build());
  }
  return count(...parts);
}

describe("the car's shapes", () => {
  it("look outwards", () => {
    const h = helmet("helmetA", 0);
    const t = tyre(0);
    const f = frontHalf(1, 0);
    const shapes = {
      helmet: h.paint,
      tread: t.tread,
      wall: t.side,
      flapR: frontFlaps(1, 0),
      flapL: frontFlaps(-1, 0),
      frontR: f.paint,
      frontL: frontHalf(-1, 0).paint,
      rear: rearFlap(0),
      arms: arms(true, 0),
      hand: hand(0),
      forearm: forearm(0),
      suit: torso(0).suit,
      cover: cover(0, false),
      skin: body(0).paint,
      grip: steeringWheel(0).grip,
      shell: steeringWheel(0).shell,
      carbon: body(0).carbon,
    };
    const inwards = Object.entries(shapes)
      .filter(([, s]) => volume(s.build()) <= 0)
      .map(([name]) => name);
    expect(inwards).toEqual([]);
    const crossed = Object.entries(shapes)
      .filter(([, s]) => twisted(s.build()) > 0)
      .map(([name, s]) => `${name} ${twisted(s.build())}`);
    expect(crossed).toEqual([]);
    expect(volume(mirrored(arms(true, 0).build()))).toBeGreaterThan(0);
    expect(mirrorGlass(1).build().vertices[5]).toBe(1);
    expect(disc(0).triangles).toBeGreaterThan(0);
  });
  it("stays within the budget: 20 cars at the start under 300,000 triangles, a third on phones", () => {
    const [near, mid, far] = [whole(0), whole(1), whole(2)];
    console.log("triangles of a car", near, mid, far);
    // On the grid some three stand within 13 m of the camera, seven more within 55 m, ten behind them.
    expect(3 * near + 7 * mid + 10 * far).toBeLessThan(300_000);
    expect(1 * near + 2 * mid + 17 * far).toBeLessThan(100_000);
  });
  it("splits large meshes without losing a triangle", () => {
    const mesh = body(0).paint.build();
    const parts = split(mesh, 1000);
    expect(parts.length).toBeGreaterThan(3);
    expect(count(...parts)).toBe(count(mesh));
    expect(Math.max(...parts.map((p) => count(p)))).toBeLessThanOrEqual(1000);
  });
});
