/** Real floodlights on the landmarks: they show cornices, columns and rivets that a glowing wall hides. */
import { type Model, placer } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { type Part, type Stage, shine } from "../../part";
import { height as anzacRoad, anzacBridge, TOWER } from "./models/anzac-bridge";
import { saintAndrews, saintMarys } from "./models/churches";
import { harbourBridge, height, PYLON } from "./models/harbour-bridge";
import { barracks, landsDepartment, queenVictoriaBuilding, townHall } from "./models/sandstone";

interface Flood {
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
const WARM = [1, 0.83, 0.6] as const;
const PALE = [1, 0.88, 0.7] as const;
const COOL = [0.84, 0.94, 1] as const;

/** `light` is what arrives at the point aimed at: a street lamp gives the road below it 1.5. */
function flood(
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

const both = (make: (side: number) => Flood[]): Flood[] => [-1, 1].flatMap(make);

export const FLOODS: readonly Flood[] = [
  // The clock tower of the Town Hall and the wings beside it.
  ...both((s) => [
    flood(townHall, [s * 16, 10, -62], [s * 1.5, 34, -44], WARM, 2.4, 0.5),
    flood(townHall, [s * 24, 1, -62], [s * 21, 13, -44], WARM, 1.5, 0.8),
  ]),
  // Its neighbour's long front with the domes.
  ...both((s) =>
    [-70, -24, 24, 70].map((z) =>
      flood(queenVictoriaBuilding, [s * 30, 2, z], [s * 16, 17, z], WARM, 1.5, 0.95),
    ),
  ),
  ...both((s) => [
    flood(saintMarys, [s * 21, 1, -72], [s * 12, 30, -46], WARM, 2.2, 0.6, 600),
    flood(saintMarys, [s * 38, 1, -14], [s * 15, 18, -10], WARM, 1.5, 0.95, 600),
    flood(saintMarys, [s * 38, 1, 24], [s * 15, 18, 20], WARM, 1.5, 0.95, 600),
  ]),
  flood(saintAndrews, [0, 1, -52], [0, 18, -30], WARM, 1.6, 0.85),
  ...both((s) => [
    flood(landsDepartment, [s * 20, 1, -46], [s * 12, 16, -26], WARM, 1.6, 0.95),
    flood(barracks, [s * 12, 1, -28], [s * 7, 8, -9], WARM, 1.3, 0.9),
  ]),
  // Up the legs of the Anzac Bridge's towers.
  ...both((s) =>
    [-TOWER, TOWER].flatMap((z) =>
      [-1, 1].map((e) =>
        flood(
          anzacBridge,
          [s * 14, anzacRoad(z) + 1, z + e * 22],
          [s * 9, 66, z],
          COOL,
          1.3,
          0.42,
          800,
        ),
      ),
    ),
  ),
  // The pylons of the Harbour Bridge, from the walks beside them.
  ...both((s) =>
    [-1, 1].flatMap((e) =>
      [-1, 1].map((d) =>
        flood(
          harbourBridge,
          [s * 5, height(e * PYLON) + 6.5, e * PYLON + d * 34],
          [s * 20, height(e * PYLON) + 18, e * PYLON + d * 10],
          PALE,
          1.7,
          0.62,
          700,
        ),
      ),
    ),
  ),
  // From each edge of its road up at the trusses across.
  ...both((s) =>
    Array.from({ length: 14 }, (_, i) => {
      const z = -234 + i * 36;
      return flood(
        harbourBridge,
        [-s * 13.2, height(z) + 1.6, z],
        [s * 15, height(z) + 24, z + 12],
        PALE,
        1.5,
        0.62,
        300,
      );
    }),
  ),
];

/** Shines those near the camera, never more than its share of the engine's lights. */
const MOST = 30;
export function createFloodlights({ engine }: Stage): Part {
  const { camera, environment, lights } = engine;
  return {
    update() {
      const on = environment.lamps;
      if (on < 0.05) return;
      const [x, , z] = camera.position as unknown as V3;
      const [fx, fz] = [camera.target[0]! - x, camera.target[2]! - z];
      let left = MOST;
      for (const { at, way, range, colour, cone, far } of FLOODS) {
        const [dx, dz] = [at[0] - x, at[2] - z];
        const away = Math.hypot(dx, dz);
        if (away > far || (away > range && dx * fx + dz * fz < 0)) continue;
        shine(
          lights,
          at[0],
          at[1],
          at[2],
          range,
          colour[0] * on,
          colour[1] * on,
          colour[2] * on,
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
