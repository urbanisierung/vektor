/** Held things that a place draws itself, see `Held::look` in crates/longshadow/src/held.rs. */
import type { Engine } from "@vektor/engine";
import { HELD_STRIDE, Thing, THING_STRIDE, THINGS_AT, type Valley } from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import { materialOf, nameOf, Stock, type Stuff } from "./index";

/** Writes place and turn of a held thing as a matrix. */
export function thingMatrix(out: Float32Array, o: number, floats: Float32Array, at: number): void {
  const x = floats[at + Thing.turn]!;
  const y = floats[at + Thing.turn + 1]!;
  const z = floats[at + Thing.turn + 2]!;
  const w = floats[at + Thing.turn + 3]!;
  out[o] = 1 - 2 * (y * y + z * z);
  out[o + 1] = 2 * (x * y + z * w);
  out[o + 2] = 2 * (x * z - y * w);
  out[o + 4] = 2 * (x * y - z * w);
  out[o + 5] = 1 - 2 * (x * x + z * z);
  out[o + 6] = 2 * (y * z + x * w);
  out[o + 8] = 2 * (x * z + y * w);
  out[o + 9] = 2 * (y * z - x * w);
  out[o + 10] = 1 - 2 * (x * x + y * y);
  for (let c = 0; c < 3; c++) out[o + 12 + c] = floats[at + c]!;
  out[o + 15] = 1;
}

/** Fills stocks in the thing's own space: its middle is the origin. */
export type DrawThing = (stock: (material: string) => Stock, size: V3, at: V3) => void;

export interface Moving {
  /** Indices of the things that it draws, in the order of the valley. */
  readonly things: readonly number[];
  update(): void;
}

/** Draws every held thing whose `look` is in `draw`. */
export function createMoving(
  engine: Engine,
  sim: Sim,
  valley: Pick<Valley, "held">,
  stuffs: Readonly<Record<string, Stuff>>,
  draw: Readonly<Record<number, DrawThing>>,
  far = 160,
): Moving {
  const { held } = valley;
  const things: number[] = [];
  for (let i = 0; i * HELD_STRIDE < held.length; i++)
    if (Object.hasOwn(draw, held[i * HELD_STRIDE + 8]!)) things.push(i);
  if (things.length === 0) return { things, update() {} };
  const transforms = engine.createTransforms(things.length);
  const matrices = new Float32Array(things.length * 16);
  for (const [n, i] of things.entries()) {
    const [, x, y, z, , w, h, d, look] = held.subarray(
      i * HELD_STRIDE,
      (i + 1) * HELD_STRIDE,
    ) as unknown as [number, number, number, number, number, number, number, number, number];
    const stocks = new Map<string, Stock>();
    const stock = (wanted: string): Stock => {
      const name = nameOf(wanted);
      let found = stocks.get(name);
      if (!found) stocks.set(name, (found = new Stock()));
      return found;
    };
    draw[look]!(stock, [w, h, d], [x, y, z]);
    for (const [name, filled] of stocks) {
      if (filled.triangles === 0) continue;
      engine.addBatch({
        mesh: engine.addMesh(filled.build()),
        material: materialOf(engine, name, stuffs),
        transforms,
        instances: new Uint32Array([n]),
        far,
      });
    }
  }
  return {
    things,
    update() {
      for (let n = 0; n < things.length; n++)
        thingMatrix(matrices, n * 16, sim.floats, THINGS_AT + things[n]! * THING_STRIDE);
      transforms.write(matrices);
    },
  };
}
