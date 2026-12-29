/** What moves and grows in a place other than New York. */
import type { Flock } from "./birds";
import type { Waters } from "./boats";
import type { Quay } from "./places";
import type { Country } from "./records";
import type { Looks } from "./table";

export interface Life extends Country {
  waters: Waters;
  flocks: readonly Flock[];
  quays: readonly Quay[];
  looks: Looks;
}

/** Runways from end to end, x, z, x, z, and how many metres of land beside and ahead of them are free of trees. */
export type Strip = readonly [number, number, number, number, number];
export const clearOf =
  (strips: readonly Strip[]) =>
  (x: number, z: number): boolean =>
    strips.some(([ax, az, bx, bz, free]) => {
      const [dx, dz] = [bx - ax, bz - az];
      const long = Math.hypot(dx, dz);
      const t = Math.max(
        -free / long,
        Math.min(1 + free / long, ((x - ax) * dx + (z - az) * dz) / long / long),
      );
      return Math.hypot(x - ax - dx * t, z - az - dz * t) < free;
    });
