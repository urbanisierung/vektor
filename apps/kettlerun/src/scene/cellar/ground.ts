/** What one walks on: flagstones over brick, the ramp of stone, the way of planks over the coal. */
import type { V3 } from "@vektor/shell";
import type { Level, Ramp } from "../../core/level";
import { type Kit, Model, random } from "../../look/kit";
import { ball } from "../../look/forms";
import { DEEP, FRONT, type Palette, WALL } from "./plan";
import { quoins, slab } from "./walls";

const THICK = 0.42;

function floor(
  model: Model,
  p: Palette,
  x0: number,
  x1: number,
  top: number,
  r: () => number,
  sides: readonly number[],
): void {
  slab(model, p.front, [x0, x1], [DEEP, top - THICK], [WALL, FRONT]);
  // Down to where it gets dark.
  quoins(model, p, [x0, x1], [Math.max(DEEP, top - 12), top - THICK], r, sides);
  slab(model, p.dim, [x0 + 0.1, x1 - 0.1], [top - THICK, top - 0.1], [WALL, FRONT - 0.1]);
  // Stones along the edge, light and worn: this is where one stands.
  const rows = [FRONT + 0.07, -0.55, -2.7, -5.1, WALL];
  for (let j = 0; j < 4; j++) {
    let x = x0 - (j === 0 ? 0.04 : 0);
    const end = x1 + (j === 0 ? 0.04 : 0);
    while (x < end - 0.01) {
      let w = 1.7 + 1.5 * r();
      if (end - x - w < 1.1) w = end - x;
      const y = top - (j === 0 ? 0.012 : 0.03) * r();
      slab(
        model,
        j === 0 ? p.kerb : p.flags,
        [x + 0.025, x + w - 0.025],
        [top - THICK, y],
        [rows[j + 1]! + 0.03, rows[j]! - (j === 0 ? 0.05 * r() : 0.03)],
        0.055,
      );
      x += w;
    }
  }
}

/** A lump with edges. */
export function lump(model: Model, p: Palette, at: V3, size: number, r: () => number): void {
  const k = Array.from({ length: 6 }, () => 0.72 + 0.5 * r());
  ball(model.flat(p.coal), at, [size, size * 0.8, size], 7, 1, ([x, y, z]) => [
    x * (x > 0 ? k[0]! : k[1]!) + 0.22 * y,
    y * (z > 0 ? k[2]! : k[3]!),
    z * (y > 0 ? k[4]! : k[5]!),
  ]);
}

function coal(model: Model, p: Palette, s: Ramp, r: () => number): void {
  const at = (x: number): number => s.y0 + ((x - s.x) / s.w) * (s.y1 - s.y0);
  const [x1, slope] = [s.x + s.w, (s.y1 - s.y0) / s.w];
  const long = Math.hypot(1, slope);
  model.flat(p.coal).prism(
    [
      [s.x, s.base],
      [x1, s.base],
      [x1, s.y1 - 0.45],
      [s.x, s.y0 - 0.45],
    ],
    [0, 0, (WALL + FRONT) / 2],
    [1, 0, 0],
    [0, 1, 0],
    (FRONT - WALL) / 2,
  );
  for (let i = 0; i < 520; i++) {
    const x = s.x + 0.2 + r() * (s.w - 0.4);
    const z = WALL + 0.3 + r() * (FRONT + 0.1 - WALL);
    const size = 0.22 + 0.42 * r() ** 2;
    // Beside the planks it lies as it fell, higher towards the wall.
    const under = Math.abs(z) < 1.5 + size ? 0.3 : 0;
    const heap = z < -1.6 ? Math.min(2.2, (-1.6 - z) * 0.5) * r() : 0;
    lump(model, p, [x, at(x) - 0.36 - size * 0.5 + heap - under, z], size, r);
  }
  // The heap's front, down to where nobody looks.
  for (let i = 0; i < 420; i++) {
    const x = s.x + 0.3 + r() * (s.w - 0.6);
    const size = 0.25 + 0.4 * r();
    const y = at(x) - 0.55 - 7 * r();
    if (y > s.base + 1) lump(model, p, [x, y, FRONT - size * 0.3], size, r);
  }
  // Boards for the barrow, end to end, with cleats over the joints' undersides.
  const parts = 3;
  for (let i = 0; i < parts; i++)
    for (let j = 0; j < 3; j++) {
      const [a, b] = [(i / parts) * s.w + 0.02, ((i + 1) / parts) * s.w - 0.02];
      const z = -0.82 + j * 0.82;
      const drop = 0.015 * r();
      model.flat(p.top).prism(
        [
          [a, a * slope - 0.2 * long - drop],
          [b, b * slope - 0.2 * long - drop],
          [b, b * slope - drop],
          [a, a * slope - drop],
        ],
        [s.x, s.y0, z],
        [1, 0, 0],
        [0, 1, 0],
        0.39,
      );
    }
}

function stoneRamp(model: Model, p: Palette, s: Ramp, r: () => number): void {
  const slope = (s.y1 - s.y0) / s.w;
  const part = (
    a: number,
    b: number,
    low: number,
    high: number,
    z0: number,
    z1: number,
    m = p.kerb,
  ) =>
    model.flat(m).prism(
      [
        [a, low < 0 ? a * slope + low : s.base - s.y0],
        [b, low < 0 ? b * slope + low : s.base - s.y0],
        [b, b * slope + high],
        [a, a * slope + high],
      ],
      [s.x, s.y0, (z0 + z1) / 2],
      [1, 0, 0],
      [0, 1, 0],
      (z1 - z0) / 2,
    );
  part(0, s.w, 0, -0.3, WALL, FRONT, p.front);
  const rows = [FRONT + 0.06, -0.55, -2.7, -5.1, WALL];
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      const w = s.w / 6;
      const m = j === 0 ? p.kerb : p.flags;
      part(
        i * w + 0.03,
        (i + 1) * w - 0.03,
        -0.42,
        -0.02 * r(),
        rows[j + 1]! + 0.03,
        rows[j]! - 0.03,
        m,
      );
    }
}

export function buildGround(kit: Kit, level: Level, p: Palette): void {
  const model = new Model();
  const r = random(23);
  for (const s of level.solids)
    if (s.y === DEEP) {
      // Stones only where it ends in the open, not where a ramp goes on.
      const sides = [-1, 1].filter((k) =>
        level.ramps.every((q) => (k < 0 ? q.x + q.w !== s.x : q.x !== s.x + s.w)),
      );
      floor(model, p, s.x, s.x + s.w, s.y + s.h, r, sides);
    }
  for (const s of level.ramps) (s.stuff === "coal" ? coal : stoneRamp)(model, p, s, r);
  kit.place(model);
}
