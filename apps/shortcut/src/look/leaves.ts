/** Grass and leaves: patches of blades, and cards with twigs over whatever is clipped into a shape. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher } from "@vektor/shell";
import { luck, type Model, type Soup } from "./kit";

type V3 = readonly [number, number, number];
/** Cells of the plants' leaf sheets (packages/plants/src/leaves.ts): u, v of the corner; the twig enters below. */
const CELL = { bush: [0.504, 0.504], beech: [0.004, 0.004], fern: [0.004, 0.004] } as const;
export type Leaf = keyof typeof CELL;

/** A square of long grass, `side` wide, in the middle of 0,0. Its lean is that of the wind and of who rides by. */
export function tuft(out: Soup, side: number, blades: number, seed: number, high = 0.92): void {
  const r = luck(seed);
  for (let i = 0; i < blades; i++) {
    const [x, z] = [r(-0.5, 0.5) * side * 1.12, r(-0.5, 0.5) * side * 1.12];
    const a = r(0, Math.PI * 2);
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const h = high * r(0.62, 1.08);
    const w = r(0.028, 0.046);
    const bend = h * r(0.12, 0.5);
    let last: [number, number] | null = null;
    const steps = 3;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const wide = w * (1 - t * t * 0.96);
      const [px, py, pz] = [x + dx * bend * t * t, h * t * (1 - 0.18 * t * (bend / h)), z + dz * bend * t * t]; // prettier-ignore
      // Lit as a meadow, not as single blades.
      const n: V3 = [-dx * 0.35 + r(-0.12, 0.12), 0.85, -dz * 0.35 + r(-0.12, 0.12)];
      const p = out.vertex(px - dz * wide, py, pz + dx * wide, ...n, 0.04, t * 0.98 + 0.01);
      const q = out.vertex(px + dz * wide, py, pz - dx * wide, ...n, 0.96, t * 0.98 + 0.01);
      if (last) {
        out.tri(last[0], last[1], q);
        out.tri(last[0], q, p);
        // Both sides: nothing is culled only with a cutout.
        out.tri(last[0], q, last[1]);
        out.tri(last[0], p, q);
      }
      last = [p, q];
    }
  }
}
/** The same place mown: short, dense, laid towards +z. */
export function stubble(out: Soup, side: number, blades: number, seed: number): void {
  const r = luck(seed);
  for (let i = 0; i < blades; i++) {
    const [x, z] = [r(-0.5, 0.5) * side * 1.06, r(-0.5, 0.5) * side * 1.06];
    const h = r(0.12, 0.19);
    const w = r(0.022, 0.034);
    const a = r(-0.5, 0.5);
    const [cx, cz] = [Math.cos(a) * w, Math.sin(a) * w];
    const lean = h * r(0.5, 1);
    const n: V3 = [r(-0.12, 0.12), 0.9, r(0.1, 0.35)];
    const a0 = out.vertex(x - cx, 0, z - cz, ...n, 0.1, 0.42);
    const b0 = out.vertex(x + cx, 0, z + cz, ...n, 0.9, 0.42);
    const c0 = out.vertex(x + r(-0.02, 0.02), h, z + lean, ...n, 0.5, 0.92);
    out.tri(a0, b0, c0);
    out.tri(a0, c0, b0);
  }
}
/** One card with a twig: `at` its middle, `out` the way it faces, `up` about where the twig grows. */
export function card(
  soup: Soup,
  at: V3,
  out: V3,
  up: V3,
  long: number,
  wide: number,
  leaf: Leaf = "bush",
  shade = 0,
  lit: V3 = out,
): void {
  // prettier-ignore
  const [u, v] = CELL[leaf];
  // Up at right angles to out.
  const d = up[0] * out[0] + up[1] * out[1] + up[2] * out[2];
  let [ax, ay, az] = [up[0] - out[0] * d, up[1] - out[1] * d, up[2] - out[2] * d];
  const l = Math.hypot(ax, ay, az) || 1;
  [ax, ay, az] = [ax / l, ay / l, az / l];
  const [sx, sy, sz] = [ay * out[2] - az * out[1], az * out[0] - ax * out[2], ax * out[1] - ay * out[0]]; // prettier-ignore
  const id = (a: number, s: number): number =>
    soup.vertex(at[0] + ax * a * long + sx * s * wide, at[1] + ay * a * long + sy * s * wide, at[2] + az * a * long + sz * s * wide, ...lit, u + (s + 0.5) * 0.492 + shade, v + (0.5 - a) * 0.492); // prettier-ignore
  const [a, b, c, e] = [id(-0.5, -0.5), id(-0.5, 0.5), id(0.5, 0.5), id(0.5, -0.5)];
  soup.tri(a, b, c);
  soup.tri(a, c, e);
}
/** An egg of a clipped shape. */
export interface Lump {
  at: V3;
  r: V3;
}
/** How deep inside the lump a point is: below 1 inside. */
const within = (l: Lump, p: V3): number =>
  Math.hypot((p[0] - l.at[0]) / l.r[0], (p[1] - l.at[1]) / l.r[1], (p[2] - l.at[2]) / l.r[2]);
/** Leaves over all lumps, none inside another; a dark heart below, so that nothing shows through. */
export function clipped(
  model: Model,
  leaves: MaterialId,
  heart: MaterialId,
  lumps: readonly Lump[],
  size: number,
  dense = 1,
  seed = 1,
  leaf: Leaf = "bush",
): void {
  // prettier-ignore
  const r = luck(seed);
  const soup = model.soup(leaves);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (const l of lumps) {
    egg(model.round(heart), l.at, [l.r[0] * 0.9, l.r[1] * 0.9, l.r[2] * 0.9]);
    const p = 1.6;
    const area = 4 * Math.PI * (((l.r[0] * l.r[1]) ** p + (l.r[0] * l.r[2]) ** p + (l.r[1] * l.r[2]) ** p) / 3) ** (1 / p); // prettier-ignore
    const n = Math.ceil((area / (size * size)) * 2.3 * dense);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const s = Math.sqrt(1 - y * y);
      const a = i * golden + r(-0.3, 0.3);
      const d: V3 = [Math.cos(a) * s, y, Math.sin(a) * s];
      const at: V3 = [l.at[0] + d[0] * l.r[0], l.at[1] + d[1] * l.r[1], l.at[2] + d[2] * l.r[2]];
      if (lumps.some((o) => o !== l && within(o, at) < 0.96)) continue;
      const n0: V3 = [d[0] / l.r[0], d[1] / l.r[1], d[2] / l.r[2]];
      const k = Math.hypot(...n0);
      const flat: V3 = [n0[0] / k, n0[1] / k, n0[2] / k];
      // Tilted a little each, or it would be a paper ball.
      let face: V3 = [flat[0] + r(-0.55, 0.55), flat[1] + r(-0.55, 0.55), flat[2] + r(-0.55, 0.55)];
      const f = Math.hypot(...face);
      face = [face[0] / f, face[1] / f, face[2] / f];
      card(soup, at, face, [r(-0.6, 0.6), 1, r(-0.6, 0.6)], size * r(0.8, 1.25), size * r(0.75, 1.1), leaf, 0, flat); // prettier-ignore
    }
  }
}
export function egg(m: Mesher, at: V3, r: V3, around = 12, rows = 7): void {
  const lines: [number, number, number][][] = [];
  for (let i = 0; i <= rows; i++) {
    const a = (i / rows) * Math.PI;
    const s = Math.max(0.001, Math.sin(a));
    lines.push(
      Array.from({ length: around }, (_, k) => {
        const b = (k / around) * Math.PI * 2;
        return [
          at[0] + Math.cos(b) * s * r[0],
          at[1] - Math.cos(a) * r[1],
          at[2] - Math.sin(b) * s * r[2],
        ];
      }),
    );
  }
  m.grid(lines, true);
}
/** Turned around the way ahead: z and radius, from the back to the front. */
export function spun(
  m: Mesher,
  profile: readonly (readonly [number, number])[],
  around: number,
  at: V3,
): void {
  // prettier-ignore
  m.grid(
    profile.map(([z, r]) =>
      Array.from({ length: around }, (_, k): [number, number, number] => {
        const a = (k / around) * Math.PI * 2;
        return [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, at[2] + z];
      }),
    ),
    true,
  );
}
/** A clipped hedge along x, `long` from end to end, with a flat top. */
export function hedge(
  model: Model,
  leaves: MaterialId,
  heart: MaterialId,
  long: number,
  high: number,
  deep: number,
  size: number,
  dense: number,
  seed: number,
  leaf: Leaf = "bush",
): void {
  // prettier-ignore
  const r = luck(seed);
  const soup = model.soup(leaves);
  const inset = size * 0.22;
  model.round(heart).box([0, (high - inset) / 2 - 0.02, 0], [long / 2 - inset, (high - inset) / 2, deep / 2 - inset], 0.08); // prettier-ignore
  const wall = (area: number, make: () => [V3, V3]): void => {
    const n = Math.ceil((area / (size * size)) * 2.1 * dense);
    for (let i = 0; i < n; i++) {
      const [at, out] = make();
      let face: V3 = [out[0] + r(-0.5, 0.5), out[1] + r(-0.4, 0.5), out[2] + r(-0.5, 0.5)];
      const f = Math.hypot(...face);
      face = [face[0] / f, face[1] / f, face[2] / f];
      const low = at[1] / high;
      card(soup, at, face, [r(-0.7, 0.7), 1, r(-0.7, 0.7)], size * r(0.8, 1.3), size * r(0.75, 1.1), leaf, low < 0.35 ? 2 : low < 0.6 ? 1 : 0, [out[0] * 0.75 + r(-0.15, 0.15), out[1] * 0.75 + 0.3, out[2] * 0.75 + r(-0.15, 0.15)]); // prettier-ignore
    }
  };
  // Soft shoulders: what stands at the edge leans out over it.
  const slack = (): number => r(-0.03, 0.03);
  wall(long * deep, () => {
    const z = r(-0.5, 0.5);
    return [
      [r(-0.5, 0.5) * long, high - 0.05 * (2 * z) ** 4 + slack(), z * deep],
      [0, 1, z * 0.7],
    ];
  });
  for (const s of [-1, 1]) {
    wall(long * high, () => [[r(-0.5, 0.5) * long, r(0.04, 0.98) * high, (s * deep) / 2 + slack()], [0, 0.12, s]]); // prettier-ignore
    wall(deep * high, () => [[(s * long) / 2 + slack(), r(0.04, 0.98) * high, r(-0.5, 0.5) * deep], [s, 0.12, 0]]); // prettier-ignore
  }
}
