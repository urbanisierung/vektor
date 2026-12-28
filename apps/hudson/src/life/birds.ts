/** Pigeons over roofs and gulls about the ferry's landings, circling. */
import { collector, type Records } from "./records";
import { Thing } from "./table";

export type Flock = readonly [
  x: number,
  y: number,
  z: number,
  birds: number,
  radius: number,
  id: number,
];

const FLOCKS: readonly Flock[] = [
  // Gulls: Whitehall, the Battery, under the Brooklyn Bridge, Liberty Island.
  [-3600, 18, 3300, 40, 90, Thing.gull],
  [-3900, 30, 3050, 30, 140, Thing.gull],
  [-2300, 40, 2500, 30, 120, Thing.gull],
  [-6300, 30, 4600, 25, 110, Thing.gull],
  // Pigeons: Times Square, Washington Square, Union Square, Brooklyn Heights, the Upper West Side.
  [-1350, 45, -3150, 60, 45, Thing.pigeon],
  [-2320, 30, 60, 60, 40, Thing.pigeon],
  [-1700, 40, -650, 50, 50, Thing.pigeon],
  [-2000, 35, 3900, 40, 40, Thing.pigeon],
  [-800, 60, -6500, 50, 55, Thing.pigeon],
];

export function flocks(all = FLOCKS): Records {
  const out = collector();
  for (const [x, y, z, birds, radius, id] of all) {
    const pigeon = id === Thing.pigeon;
    for (let i = 0; i < birds; i++) {
      const a = (i * 0.618) % 1;
      const b = (i * 0.414) % 1;
      // Pigeons turn together; gulls each their own way.
      const phase = pigeon ? a * 0.12 : a;
      const wide = radius * (pigeon ? 0.9 + 0.2 * b : 0.3 + b);
      out.orbit(id, [x, y + (pigeon ? b * 6 : b * 25), z], phase, wide, pigeon ? 11 : 7, 3);
    }
  }
  return out.done();
}
