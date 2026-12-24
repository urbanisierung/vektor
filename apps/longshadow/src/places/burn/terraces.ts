/** The terraces: walls of dry stone that have bulged and partly fallen, earth behind them, dead vines. */
import { add, scale, type V3 } from "@vektor/shell";
import { type Block, luck, noise, timber } from "../kit/ruin";
import { along, type Ctx, limb, patch, quad, rock, stone, tri, UP } from "./shapes";

/** A stretch of wall that has come down. */
interface Gap {
  at: number;
  half: number;
  deep: number;
}

/** One face of a wall: `mid` at its foot, `wide` to both sides along `u`, looking to `n`. */
function wall(
  ctx: Ctx,
  [mid, u, n]: readonly [V3, V3, V3],
  wide: number,
  high: number,
  seed: number,
): void {
  const red = ctx.stock("burnRed");
  const pale = ctx.stock("burnStone");
  const earth = ctx.stock("burnWood");
  // Each wall was laid by somebody else and has stood differently.
  const course = 0.2 + 0.12 * luck(seed, 1);
  const long = 0.34 + 0.3 * luck(seed, 2);
  const share = 0.1 + 0.55 * luck(seed, 3);
  const gaps: Gap[] = [0, 1]
    .filter((i) => luck(seed, i, 4) < 0.55 && wide > 2)
    .map((i) => ({
      at: (luck(seed, i, 5) - 0.5 + i - 0.5) * wide * 0.8,
      half: 0.5 + 0.8 * luck(seed, i, 6),
      deep: high * (0.35 + 0.4 * luck(seed, i, 7)),
    }));
  const lost = (a: number): number =>
    gaps.reduce(
      (most, g) => Math.max(most, g.deep * Math.min(1, 1.6 * (1 - ((a - g.at) / g.half) ** 2))),
      0,
    );
  const top = (a: number): number =>
    high - 0.16 * Math.abs(noise([a * 1.3, seed, 0])) - Math.max(0, lost(a));
  const belly = (a: number, y: number): number =>
    0.22 * Math.max(0, noise([a * 0.75, y * 1.4, seed * 3])) * Math.sin(Math.min(1, y / high) * 3);
  let y = 0;
  for (let r = 0; y < high - 0.06; r++) {
    const tall = course * (0.7 + 0.6 * luck(seed, r, 8));
    for (let a = -wide, i = 0; a < wide - 0.05; i++) {
      let w = long * (0.5 + 1.3 * luck(seed, r, i + 20) ** 1.5);
      if (wide - a - w < long * 0.4) w = wide - a;
      const c = a + w / 2;
      const up = y + tall / 2 + 0.06 * noise([c * 1.1, r, seed]);
      if (up + tall * 0.2 < top(c))
        stone(
          luck(seed, r, i + 50) < share ? pale : red,
          along(mid, u, c, UP, up, n, belly(c, up) - 0.03 + 0.03 * luck(seed, r, i)),
          [u, UP, n],
          [w / 2 - 0.012, tall / 2 - 0.008],
          0.08,
          seed + r * 31 + i * 7.7,
          0.14,
        );
      a += w;
    }
    y += tall;
  }
  // Shade in the joints, and where it fell the earth behind it that slumps over what is left.
  const pieces = Math.ceil((2 * wide) / 0.35);
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [-wide + (2 * wide * i) / pieces, -wide + (2 * wide * (i + 1)) / pieces];
    const p = (t: number, height: number, out: number): V3 => along(mid, u, t, UP, height, n, out);
    const [ha, hb] = [Math.max(0.05, top(a) - 0.06), Math.max(0.05, top(b) - 0.06)];
    quad(earth, p(a, 0, -0.1), p(b, 0, -0.1), p(b, hb, -0.1), p(a, ha, -0.1));
    if (lost((a + b) / 2) > 0.05)
      quad(pale, p(a, ha, -0.08), p(b, hb, -0.08), p(b, high, -0.5), p(a, high, -0.5));
  }
  gaps.forEach((g, k) => {
    // Stones that came down with the earth and lie on its slope.
    for (let i = 0; i < 9; i++) {
      const t = g.at + (luck(seed, k, i + 150) - 0.5) * g.half * 1.6;
      const up = luck(seed, k, i + 170);
      const p = along(mid, u, t, UP, top(t) + (high - top(t)) * up, n, -0.06 - 0.4 * up);
      const s = 0.07 + 0.09 * luck(seed, k, i + 190);
      rock(red, p, [s * 1.2, s * 0.7, s], i + seed + 7, 2, i * 2.1);
    }
    for (let i = 0; i < 12; i++) {
      const out = 0.1 + 0.6 * luck(seed, k, i + 90) ** 2;
      const s = 0.06 + 0.13 * luck(seed, k, i + 110) * (1 - out);
      const p = along(mid, u, g.at + (luck(seed, k, i + 130) - 0.5) * g.half * 2, UP, 0, n, out);
      rock(
        luck(seed, i, 9) < share ? pale : red,
        [p[0], ctx.ground(p[0], p[2]) + s * 0.4, p[2]],
        [s * 1.2, s * 0.7, s],
        i + seed,
        2,
        i * 1.3,
      );
    }
  });
  // Flat cap stones, where some are left.
  if (luck(seed, 10) < 0.3) return;
  for (let a = -wide, i = 0; a < wide - 0.05; i++) {
    let w = 0.35 + 0.65 * luck(seed, i, 11);
    if (wide - a - w < 0.3) w = wide - a;
    const c = a + w / 2;
    if (lost(c) < 0.05 && luck(seed, i, 12) > 0.18)
      stone(
        luck(seed, i, 13) < share ? pale : red,
        along(mid, u, c, UP, top(c) - 0.01, n, -0.12 + 0.06 * luck(seed, i, 14)),
        [u, scale(n, -1), UP],
        [w / 2 - 0.015, 0.2],
        0.05 + 0.05 * luck(seed, i, 15),
        i + seed,
        0.09,
      );
    a += w;
  }
}

export function terraces(ctx: Ctx, blocks: readonly Block[]): void {
  const red = ctx.stock("burnRed");
  const wood = ctx.stock("burnWood");
  for (const b of blocks) {
    const [w, h, d] = b.half;
    const [cx, cy, cz] = b.at;
    const top = cy + h;
    const faces: readonly [V3, V3, number, number][] = [
      [[1, 0, 0], [0, 0, -1], w, d],
      [[-1, 0, 0], [0, 0, 1], w, d],
      [[0, 0, 1], [1, 0, 0], d, w],
      [[0, 0, -1], [-1, 0, 0], d, w],
    ];
    faces.forEach(([n, u, deep, wide], f) => {
      const foot = [-0.8, 0, 0.8].map((s) => {
        const p = add([cx, 0, cz], add(scale(n, deep), scale(u, s * wide)));
        return ctx.ground(p[0], p[2]);
      });
      const bottom = Math.max(cy - h, Math.min(...foot) - 0.2);
      if (top - bottom < 0.25) return;
      const mid: V3 = [cx + n[0] * (deep - 0.03), bottom, cz + n[2] * (deep - 0.03)];
      wall(ctx, [mid, u, n], wide - 0.02, top - 0.04 - bottom, b.index * 13 + f * 101);
    });
    // Cracked earth in flat clods, strewn with chips and the tangle of what grew there.
    const [n, m] = [Math.ceil((2 * d) / 0.8), Math.ceil((2 * w) / 0.3)];
    const soil = patch(n, m, (a, c) => {
      const [px, pz] = [cx - w + 0.22 + a * (2 * w - 0.44), cz - d + 0.22 + c * (2 * d - 0.44)];
      return [px, top - 0.12 + 0.07 * noise([px * 1.7, b.index, pz * 1.7]), pz];
    });
    const dirt = ctx.stock("burnStone");
    for (let r = 0; r < n; r++)
      for (let i = 0; i < m; i++) {
        const [p, q] = [soil[r]![i]!, soil[r]![i + 1]!];
        const [s, t] = [soil[r + 1]![i]!, soil[r + 1]![i + 1]!];
        tri(dirt, p, t, q);
        tri(dirt, p, s, t);
      }
    for (let i = 0; i < 16; i++) {
      const px = cx - w + 0.5 + (2 * w - 1) * luck(b.index, i, 124);
      const pz = cz - d + 0.5 + (2 * d - 1) * luck(b.index, i, 125);
      const s = 0.06 + 0.1 * luck(b.index, i, 126);
      stone(red, [px, top - 0.08, pz], [[1, 0, 0], [0, 0, -1], UP], [s, s * 0.7], s * 0.6, i);
      if (i % 3) continue;
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + i;
        const end: V3 = [
          px + Math.cos(a) * 0.3,
          top + 0.08 + 0.15 * luck(i, k),
          pz + Math.sin(a) * 0.3,
        ];
        limb(wood, [[px, top - 0.08, pz], end], [0.012, 0.002], 3);
      }
    }
    timber(ctx.stock("burnRed", "far"), b, b.half, [0, 0, 0], 1, 0);
    // Stakes in a row near the edge, a dead vine winding along them.
    let last: V3 | undefined;
    for (let i = 0, z = cz - d + 0.6; z < cz + d - 0.3; i++, z += 1.15) {
      const x = cx + w - 0.65;
      const lean = 0.14 * (luck(b.index, i, 121) - 0.5);
      const tall = 0.75 + 0.35 * luck(b.index, i, 122);
      const head: V3 = [x + lean, top + tall, z - lean];
      limb(wood, [[x, top - 0.1, z], head], [0.04, 0.028], 5);
      const knot: V3 = [x + lean * 0.7, top + tall * 0.7, z];
      if (last && luck(b.index, i, 123) > 0.25) {
        const sag: V3 = [
          (last[0] + knot[0]) / 2 + 0.1,
          (last[1] + knot[1]) / 2 - 0.2,
          (last[2] + knot[2]) / 2,
        ];
        limb(wood, [last, sag, knot], [0.022, 0.015, 0.02], 4, 0.6, i);
        limb(wood, [sag, [sag[0] + 0.15, sag[1] - 0.22, sag[2] + 0.1]], [0.012, 0.004], 3);
      }
      last = knot;
    }
  }
}
