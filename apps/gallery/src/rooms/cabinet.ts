/** The Cabinet of Light: white walls, pale boards, round openings in the roof. */
import { ceiling, floor, linings, strip, walls } from "../build/shell";
import type { Kit } from "../look/kit";
import { onWall, type Rect, roomOf, WINDOWS } from "../plan";
import type { V3 } from "@vektor/shell";
import { benchesOf, blockBench } from "./parts";

/** Middles and radii of the skylights. */
const EYES = [
  [12.6, -9.2, 0.75],
  [16, -9.4, 0.95],
  [19.4, -9.1, 0.75],
  [12.8, -3.4, 0.95],
  [16.2, -3.3, 0.75],
  [19.5, -3.5, 0.95],
] as const;
const DEEP = 0.85;

export function buildCabinet(kit: Kit): void {
  const r = kit.room("cabinet");
  const { m } = r;
  const { max } = roomOf("cabinet");
  const top = max[1];
  floor(r, "cabinet", m.boards);
  walls(r, "cabinet", m.white, 0, top + 0.05);
  strip(r, "cabinet", m.paintWhite, 0.012, 0.1, 0.012, 0.003, 0.08);
  linings(r, "cabinet", m.boards, { casing: 0.07, out: 0.02 });
  const holes = EYES.map(([x, z, q]): Rect => [x - q, z - q, x + q, z + q]);
  ceiling(r, "cabinet", m.white, top, holes, 0.25);
  // Each square hole is closed to a circle, with a drum above it that widens to the sky.
  const sides = 48;
  for (const [x, z, q] of EYES) {
    const circle = (rad: number, y: number): V3[] =>
      Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * Math.PI * 2;
        return [x + Math.cos(a) * rad, y, z + Math.sin(a) * rad];
      });
    const square: V3[] = Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const l = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      return [x + (Math.cos(a) / l) * q, top, z + (Math.sin(a) / l) * q];
    });
    r.round(m.white).grid(
      [square, circle(q - 0.02, top), circle(q - 0.02, top + 0.02), circle(q + 0.1, top + DEEP)],
      true,
    );
    // The outside of the drum, so that no light leaks in.
    r.round(m.white).grid([circle(q + 0.16, top + DEEP), circle(q + 0.16, top + 0.2)], true);
    for (const a of [0, Math.PI / 2])
      r.flat(m.paintWhite).box([x, top + DEEP - 0.03, z], [q + 0.1, 0.03, 0.018], 0, a);
  }
  // The window to the garden: a deep frame of pale wood with a seat in it.
  const window = WINDOWS.find((w) => w.room === "cabinet")!;
  const [u0, y0, u1, y1] = window.rect;
  const bar = (
    a: number,
    b: number,
    c: number,
    d: number,
    out0: number,
    out1: number,
    material = m.boards,
  ): void => {
    const p = onWall("cabinet", "e", a, b, out0);
    const q = onWall("cabinet", "e", c, d, out1);
    r.slab(
      material,
      [Math.min(p[0], q[0]), b, Math.min(p[2], q[2])],
      [Math.max(p[0], q[0]), d, Math.max(p[2], q[2])],
      0.005,
    );
  };
  bar(u0, y0 - 0.05, u1, y0, -0.45, 0.32);
  bar(u0, y1 - 0.05, u1, y1, -0.4, 0.02);
  bar(u0, y0, u0 + 0.05, y1 - 0.05, -0.4, 0.02);
  bar(u1 - 0.05, y0, u1, y1 - 0.05, -0.4, 0.02);
  const mid = u0 + (u1 - u0) * 0.68;
  bar(mid - 0.025, y0, mid + 0.025, y1 - 0.05, -0.36, -0.28, m.paintWhite);
  bar(u0 + 0.05, y0, u1 - 0.05, y1 - 0.05, -0.325, -0.315, m.glass);
  for (const b of benchesOf("cabinet")) blockBench(r, b, m.boards, m.boards);
}
