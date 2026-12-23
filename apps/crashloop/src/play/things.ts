/** What the player looks at and where they are. No allocation in `thingAt` and `areaAt`. */
import { type Area, AREAS, type V3 } from "../building/plan";

export interface Thing {
  at: V3;
  /** "E  take the pages". Null: there is nothing to do now. */
  prompt(): string | null;
  use(): void;
}

const NEAR = 2.2;
/** Cosine between the look and the way to it. */
const FACING = 0.86;

export function thingAt(
  eye: ArrayLike<number>,
  yaw: number,
  pitch: number,
  things: readonly Thing[],
): Thing | null {
  const flat = Math.cos(pitch);
  const [lx, ly, lz] = [-Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat];
  let best: Thing | null = null;
  let most = FACING;
  for (let i = 0; i < things.length; i++) {
    const thing = things[i]!;
    const dx = thing.at[0] - eye[0]!;
    const dy = thing.at[1] - eye[1]!;
    const dz = thing.at[2] - eye[2]!;
    const distance = Math.hypot(dx, dy, dz);
    if (distance > NEAR || distance < 0.01) continue;
    const facing = (dx * lx + dy * ly + dz * lz) / distance;
    if (facing <= most || thing.prompt() === null) continue;
    most = facing;
    best = thing;
  }
  return best;
}

/** The area at a point, null in a wall or outside. */
export function areaAt(x: number, y: number, z: number): Area | null {
  for (let i = 0; i < AREAS.length; i++) {
    const { min, max } = AREAS[i]!;
    if (x >= min[0] && x <= max[0] && y >= min[1] && y <= max[1] && z >= min[2] && z <= max[2])
      return AREAS[i]!;
  }
  return null;
}
