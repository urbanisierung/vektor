/** Where everything of the clock tower is: dials, bells, stairs, the stuffs, and shapes that all of it shares. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import type { Kit, Model } from "../../look/kit";

export type P2 = readonly [number, number];
export const X: V3 = [1, 0, 0];
export const Y: V3 = [0, 1, 0];
export const Z: V3 = [0, 0, 1];
export const TAU = Math.PI * 2;

/** Front and back of the piers, face of the wall with the dials. */
export const FRONT = 1.8;
export const BACK = -4.2;
export const WALL = -14;
export const DEEP = -8;
/** Middle of the wheels that one rides, from front to back. */
export const WHEEL = -1.3;
/** From the ground to the sun: low behind the dials, so that their light falls on the way. */
export const SUN = [0.34, 0.27, -0.9] as const;

export interface Dial {
  x: number;
  y: number;
  r: number;
}
export const DIALS: readonly Dial[] = [
  { x: 5.4, y: 4.3, r: 5.9 },
  { x: 28.6, y: 4.4, r: 6.4 },
  { x: 71, y: 12.2, r: 6.8 },
  { x: 104, y: 12, r: 6.6 },
  { x: 145, y: 17.6, r: 8.2 },
  { x: 186, y: 17.6, r: 6.8 },
  { x: 220.6, y: 20.8, r: 6.8 },
  { x: 246.4, y: 24, r: 6.2 },
];

/** Trains on the fronts of the piers: x, angle, to which side they go on (1 right), height, module. */
export const FRONTS: readonly (readonly [number, number, number, number?, number?])[] = [
  [127.6, 0.3, 1, 13, 0.15],
  [130, 1.3, -1, 8.6, 0.11],
  [168.2, 0.7, 1, 23.6, 0.12],
  [-3.4, 0, 1],
  [14.6, 1, -1],
  [42.4, 2, 1],
  [54, 0.4, -1],
  [82.8, 1, 1],
  [115.4, 2, 1],
  [160.6, 0.3, -1],
  [200.4, 1.2, 1],
  [236.8, 0.2, 1],
  [250.4, 1.4, -1],
];

export type Palette = ReturnType<typeof createPalette>;
export function createPalette({ stuff }: Kit) {
  const { of, plain } = stuff;
  return {
    front: of("brick", 0xc79c84),
    wall: of("brick", 0x9c7b68),
    dim: of("brick", 0x77604f),
    cap: of("limestone", 0xffffff, { baseColor: [1.7, 1.5, 1.2] }),
    stone: of("limestone", 0xffffff, { baseColor: [1.02, 0.9, 0.72] }),
    dull: of("limestone", 0xffffff, { baseColor: [0.6, 0.52, 0.42] }),
    /** Oak: where one stands, its sides, far away. */
    top: of("board", 0xe6bc82),
    oak: of("board", 0xa97b4e),
    dark: of("board", 0x76553a),
    iron: of("metal", 0x4b4643, { metallic: 0.4 }),
    /** Castings are painted, with lines of gold. */
    green: of("enamel", 0x23503f, { clearcoat: 0.3, tiling: 0.4 }),
    gold: plain({ baseColor: [1.1, 0.5, 0.12], roughness: 0.28, metallic: 0.55 }),
    brass: of("own_brass", 0xffffff, { baseColor: [1.15, 0.43, 0.09], metallic: 0.6 }),
    old: of("own_brass", 0xffffff, { baseColor: [0.66, 0.24, 0.055], metallic: 0.55 }),
    steel: of("metal", 0xb9bcc0, { metallic: 0.75 }),
    bronze: of("metal", 0x7f8f72, { metallic: 0.45 }),
    rope: plain({ baseColor: [0.42, 0.29, 0.15], roughness: 0.95 }),
    black: plain({ baseColor: [0.006, 0.005, 0.005], roughness: 1 }),
    shade: plain({ baseColor: [0.02, 0.012, 0.007], roughness: 0.8 }),
    /** Kept low: that much of the picture shines. */
    opal: plain({
      baseColor: [1, 1, 1],
      roughness: 0.4,
      layer: stuff.layer("own_opal"),
      tiling: 0,
      lit: true,
      emissive: [2.05, 1.66, 1.3],
    }),
  };
}

/** A box by its ends. */
export function slab(
  model: Model,
  material: MaterialId,
  [x0, x1]: P2,
  [y0, y1]: P2,
  [z0, z1]: P2,
  bevel = 0,
): void {
  model
    .flat(material)
    .box(
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
      bevel,
    );
}

/** Links of iron from `at` downwards. */
export function chain(model: Model, material: MaterialId, at: V3, length: number, size = 1): void {
  const step = 0.3 * size;
  for (let i = 0; i * step < length; i++) {
    const y = at[1] - (i + 0.5) * step;
    const ring = Array.from({ length: 7 }, (_, k): V3 => {
      const a = (k / 6) * TAU;
      const [s, c] = [Math.sin(a) * 0.09 * size, Math.cos(a) * 0.19 * size];
      return i % 2 ? [at[0] + s, y + c, at[2]] : [at[0], y + c, at[2] + s];
    });
    model.round(material).pipe(ring, 0.034 * size, 4);
  }
}

/** A ring in the plane of the picture: from radius `r0` to `r1`, from z `z0` to `z1`. */
export function hoop(
  model: Model,
  material: MaterialId,
  [x, y]: P2,
  [r0, r1]: P2,
  [z0, z1]: P2,
  sides = 48,
): void {
  const ring = (r: number, z: number): V3[] =>
    Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
    });
  const rows = [ring(r0, z0), ring(r0, z1), ring(r1, z1), ring(r1, z0), ring(r0, z0)];
  model.round(material).grid(rows.toReversed(), true);
}

/** Turned around the line that looks at the camera: z and radius, from the back to the front. */
export function knob(
  model: Model,
  material: MaterialId,
  [x, y]: P2,
  profile: readonly P2[],
  sides = 20,
): void {
  const rows = profile.map(([z, r]) =>
    Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
    }),
  );
  model.round(material).grid(rows, true);
}

/** How high the way is at `x`, roughly: over the gaps that of the piers beside them. */
export function floorAt(level: Level, x: number): number {
  let [y, best] = [0, Infinity];
  for (const s of level.solids) {
    if (s.y !== DEEP) continue;
    const off = Math.max(s.x - x, x - s.x - s.w, 0);
    if (off < best) [y, best] = [s.y + s.h, off];
  }
  return y;
}
