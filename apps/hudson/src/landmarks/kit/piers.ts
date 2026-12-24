/** Upright strips on the walls of an outline, in step with the bays that `Shape.walls` fits to each wall. */
import { area, type Outline, type Shape } from "./shape";

export interface Piers {
  from: number;
  to: number;
  /** Metres of one bay as `walls` has it: 1.6 for deco. */
  bay?: number;
  /** A strip every so many bays, the first after `first`. */
  every: number;
  first?: number;
  wide: number;
  /** Metres before the wall. */
  proud: number;
}

export function piers(shape: Shape, outline: Outline, p: Piers): void {
  const n = outline.length;
  const step = area(outline) > 0 ? 1 : n - 1;
  for (let k = 0, i = 0; k < n; k++, i = (i + step) % n) {
    const [a, b] = [outline[i]!, outline[(i + step) % n]!];
    const [dx, dz] = [a[0] - b[0], a[1] - b[1]];
    const long = Math.hypot(dx, dz);
    if (long < p.wide) continue;
    const bays = Math.max(1, Math.round(long / (p.bay ?? 1.6)));
    const [ux, uz] = [dx / long, dz / long];
    for (let c = p.first ?? 0; c <= bays; c += p.every) {
      const at = Math.min(Math.max((c / bays) * long, p.wide / 2), long - p.wide / 2);
      const [l, r] = [at - p.wide / 2, at + p.wide / 2].map((s) => [
        b[0] + ux * s - uz * p.proud,
        b[1] + uz * s + ux * p.proud,
      ]) as [[number, number], [number, number]];
      shape.face([
        [l[0], p.from, l[1]],
        [r[0], p.from, r[1]],
        [r[0], p.to, r[1]],
        [l[0], p.to, l[1]],
      ]);
    }
  }
}
