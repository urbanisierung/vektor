/** What stands or rises at places of its own: the port's cranes, steam from the streets, the park's fountain. */
import { type Engine, ParticleKind } from "@vektor/engine";
import type { Part } from "../game";
import { collector, type Records } from "./records";
import { Thing } from "./table";

type Point = readonly [number, number];
const at = ([lon, lat]: Point): [number, number] => [
  (lon + 73.97) * 84_358,
  (40.73 - lat) * 111_050,
];

/** From, to, cranes, and the way their arms reach (radians from +x towards +z). Metres. */
export type Quay = readonly [from: Point, to: Point, cranes: number, heading: number];
const PORT: readonly Quay[] = [
  [[-74.1435, 40.6885], [-74.1385, 40.6735], 7, 0],
  [[-74.1555, 40.6765], [-74.1515, 40.6655], 5, 0],
  [[-74.0135, 40.6835], [-74.0165, 40.677], 3, Math.PI],
  [[-74.1785, 40.6445], [-74.1885, 40.6435], 3, -Math.PI / 2],
];
const QUAYS = PORT.map(([from, to, count, heading]): Quay => [at(from), at(to), count, heading]);

export function cranes(quays: readonly Quay[] = QUAYS): Records {
  const out = collector();
  for (const [from, to, count, heading] of quays) {
    const [ax, az] = from;
    const [bx, bz] = to;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      out.thing(Thing.crane, [ax + (bx - ax) * t, 2, az + (bz - az) * t], t, heading, 1);
    }
  }
  return out.done();
}

/** Steam from the street, in Midtown and downtown. */
const VENTS: readonly (readonly [number, number])[] = (
  [
    [-73.9857, 40.7572],
    [-73.9818, 40.755],
    [-73.9781, 40.7527],
    [-73.9845, 40.7484],
    [-73.9764, 40.758],
    [-73.9903, 40.7505],
    [-73.9712, 40.7614],
    [-73.9992, 40.7411],
    [-74.0089, 40.7075],
    [-74.0051, 40.7114],
  ] as const
).map(at);
const FOUNTAIN = at([-73.9709, 40.7742]);
/** Metres within which a puff is worth drawing. */
const NEAR = 600;

export function createSteam(engine: Engine, wind: () => readonly [number, number]): Part {
  const near = (x: number, z: number): boolean => {
    const dx = x - engine.camera.position[0]!;
    const dz = z - engine.camera.position[2]!;
    return dx * dx + dz * dz < NEAR * NEAR;
  };
  return {
    update(dt) {
      const [wx, wz] = wind();
      for (let i = 0; i < VENTS.length; i++) {
        const [x, z] = VENTS[i]!;
        if (near(x, z)) {
          engine.effects.emit(ParticleKind.smoke, x, 14, z, wx * 0.3, 3, wz * 0.3, 14 * dt);
        }
      }
      const [x, z] = FOUNTAIN;
      if (near(x, z)) engine.effects.emit(ParticleKind.splash, x, 20, z, 0, 6, 0, 60 * dt);
    },
  };
}
