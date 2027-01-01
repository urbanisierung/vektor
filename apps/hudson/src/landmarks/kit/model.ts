/** One landmark: pure geometry, so that a worker can make it. */
import type { Engine, MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { Shape } from "./shape";
import { STUFFS, type StuffName } from "./stuffs";

export interface Model {
  /** `id` in list.ts, or a name of its own. */
  id: string;
  /** A piece of the land or a small thing beside a sight: it is no sight itself. */
  scenery?: true;
  /** Ids in packages/newyork/landmarks.json it draws instead of the map. Add them to `MODELLED` there too. */
  marks?: readonly number[];
  /** Where its axes begin: metres, y above the sea. */
  at: V3;
  /** Compass bearing in degrees to which its front (-z) looks. */
  bearing?: number;
  /** Metres from the camera to `at` where the far shape takes over. Default 1600. */
  far?: number;
  /** Phones only: metres beyond `far` at which the close shapes are fetched. Default 700, for an aircraft; 300 does for a car and saves memory. */
  ahead?: number;
  build(kit: Kit): void;
  /** For what moves or changes: made on the main thread once the meshes are there. `update` must not allocate. */
  live?(engine: Engine, place: (local: V3) => V3): Part;
}
export type Level = "near" | "far" | "both";
export interface Piece extends MeshData {
  stuff: StuffName;
  level: Level;
}
/** Straight bar one can touch, in the model's axes: from a to b, `wide` sideways, `high` upwards. */
export interface Solid {
  a: V3;
  b: V3;
  wide: number;
  high: number;
  flags: number;
}
/** Flags of a solid, as the sim reads them: an aircraft can stand on it; buildings of the map in it are left out of the sim. */
export const STAND = 1;
export const ERASE = 2;

export class Kit {
  private readonly shapes = new Map<string, { stuff: StuffName; level: Level; shape: Shape }>();
  readonly solids: Solid[] = [];

  /** The shape of a stuff that is seen near by, far away, or always. Ask again as often as you like. */
  near = (stuff: StuffName): Shape => this.shape(stuff, "near");
  far = (stuff: StuffName): Shape => this.shape(stuff, "far");
  both = (stuff: StuffName): Shape => this.shape(stuff, "both");
  private shape(stuff: StuffName, level: Level): Shape {
    const key = `${stuff} ${level}`;
    let found = this.shapes.get(key);
    if (!found) {
      const { repeat, windows, lines } = STUFFS[stuff];
      found = { stuff, level, shape: new Shape(repeat, windows ?? null, lines) };
      this.shapes.set(key, found);
    }
    return found.shape;
  }
  /** For the aircraft to touch. Only for what the map does not have: bridges, statues, wheels. */
  solid(a: V3, b: V3, wide: number, high = wide, flags = 0): void {
    this.solids.push({ a, b, wide, high, flags });
  }
  pieces(): Piece[] {
    return [...this.shapes.values()].flatMap(({ stuff, level, shape }) =>
      shape.triangles ? [{ stuff, level, ...shape.build() }] : [],
    );
  }
  triangles(level: "near" | "far"): number {
    let sum = 0;
    for (const s of this.shapes.values())
      if (s.level === level || s.level === "both") sum += s.shape.triangles;
    return sum;
  }
}

/** Radians to the left for `Shape.place` and the matrix. */
export const yawOf = (bearing = 0): number => (-bearing * Math.PI) / 180;

export function make(model: Model): { pieces: Piece[]; solids: Solid[] } {
  const kit = new Kit();
  model.build(kit);
  return { pieces: kit.pieces(), solids: kit.solids };
}
/** From the model's axes to the world. */
export function placer({ at, bearing }: Model): (local: V3) => V3 {
  const [s, c] = [Math.sin(yawOf(bearing)), Math.cos(yawOf(bearing))];
  return ([x, y, z]) => [c * x + s * z + at[0], y + at[1], c * z - s * x + at[2]];
}
