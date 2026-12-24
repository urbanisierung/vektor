/** The Kite's kit with the Heron's paints, the livery lines, and what both halves of an aircraft need. */
import { glyphs, textWidth, type V3 } from "@vektor/shell";
import type { Joint, Rig } from "../rig";
import { createKit as createKiteKit, frame, type Group, type Kit as KiteKit } from "../kite/kit";
import { type Cut, curve, type Skin, type Surface } from "../shape";
import type { PaintName } from "./materials";

export const REGISTRATION = "HN-472";

export type Kit = Omit<KiteKit, "skin" | "heaps"> & {
  skin(paint: PaintName, joint?: Joint, group?: Group): Skin;
  heaps(): { joint: Joint; paint: PaintName; group: Group; local: Skin }[];
};
/** The kit only files meshes by the paint's name, so other names do. */
export const createKit = (rig: Rig): Kit => createKiteKit(rig) as unknown as Kit;

/** Where the upper colour ends, along the flank and up into the tail. */
const split = curve([
  [-2.3, 0.14],
  [-1.45, 0.13],
  [-0.6, 0.08],
  [0.6, 0.06],
  [1.8, 0.1],
  [3, 0.19],
  [4, 0.26],
  [5.3, 0.34],
]);
export const splitAt = (z: number): number => split(z)[0]!;
/** Positive in the upper colour; the stripe lies under it; then the lower colour. */
export const UPPER: Cut = ([, y, z]) => y - splitAt(z);
/** Two cuts, not one: a band thinner than the net's cells is only found edge by edge. */
export const STRIPE: readonly Cut[] = [
  ([, y, z]) => splitAt(z) - y,
  ([, y, z]) => y - splitAt(z) + 0.075,
];
export const LOWER: Cut = ([, y, z]) => splitAt(z) - 0.075 - y;
export const PIN: Cut = ([, y, z]) => y - splitAt(z) + 0.11;
/** The fin's cap. */
export const FINCAP: Cut = ([, y, z]) => y - 1.27 + (z - 4.6) * 0.12;
/** The wing tips' colour. */
export const TIP: Cut = ([x]) => Math.abs(x) - 4.72;

/** A closed smooth ring: `section(s)` is [along the axis, radius], s once around; the axis points to -z. */
export function ringSurface(
  section: (s: number) => readonly [number, number],
  centre: V3,
  axis: V3 = [0, 0, -1],
): Surface {
  const [u, v, w] = frame(axis);
  return (s, a) => {
    const [along, r] = section(s);
    const [c, n] = [Math.cos(a) * r, Math.sin(a) * r];
    return [
      centre[0] + w[0] * along + u[0] * c + v[0] * n,
      centre[1] + w[1] * along + u[1] * c + v[1] * n,
      centre[2] + w[2] * along + u[2] * c + v[2] * n,
    ];
  };
}

export const lettering = (size: number): { width: number; shapes: ReturnType<typeof glyphs> } => ({
  width: textWidth(REGISTRATION, size),
  shapes: glyphs(REGISTRATION, size),
});
