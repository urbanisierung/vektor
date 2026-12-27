/** Real floodlights on the landmarks: they show cornices, columns and rivets that a glowing wall hides. */
import { type Model, placer } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { type Part, type Stage, shine } from "../part";

export interface Flood {
  at: V3;
  /** Unit. */
  way: V3;
  range: number;
  colour: V3;
  /** Cosines of the cone, outside and inside. */
  cone: readonly [number, number];
  /** From how far it counts. */
  far: number;
}

/** `light` is what arrives at the point aimed at: a street lamp gives the road below it 1.5. */
export function flood(
  model: Model,
  from: V3,
  to: V3,
  [r, g, b]: readonly [number, number, number],
  light: number,
  half = 0.6,
  far = 420,
): Flood {
  const [at, aim] = [placer(model)(from), placer(model)(to)];
  const d = [aim[0] - at[0], aim[1] - at[1], aim[2] - at[2]] as const;
  const long = Math.hypot(...d);
  const power = light * long * long;
  return {
    at,
    way: [d[0] / long, d[1] / long, d[2] / long],
    range: long * 2.4,
    colour: [r * power, g * power, b * power],
    cone: [Math.cos(half), Math.cos(half * 0.45)],
    far,
  };
}

/** What `make` gives for the left, -1, and for the right. */
export const both = (make: (side: number) => Flood[]): Flood[] => [-1, 1].flatMap(make);

/** Shines those near the camera, the first ones of the list first, never more than `most` of the engine's lights. */
export function createFloodlights({ engine }: Stage, floods: readonly Flood[], most = 30): Part {
  const { camera, environment, lights } = engine;
  return {
    update() {
      const on = environment.lamps;
      if (on < 0.05) return;
      const [x, , z] = camera.position as unknown as V3;
      const [fx, fz] = [camera.target[0]! - x, camera.target[2]! - z];
      let left = most;
      for (const { at, way, range, colour, cone, far } of floods) {
        const [dx, dz] = [at[0] - x, at[2] - z];
        const away = Math.hypot(dx, dz);
        if (away > far || (away > range && dx * fx + dz * fz < 0)) continue;
        // Nobody sees one go on.
        const strong = on * Math.min(1, (1 - away / far) * 6);
        shine(
          lights,
          at[0],
          at[1],
          at[2],
          range,
          colour[0] * strong,
          colour[1] * strong,
          colour[2] * strong,
          way[0],
          way[1],
          way[2],
          cone[0],
          cone[1],
        );
        if (--left === 0) return;
      }
    },
  };
}
