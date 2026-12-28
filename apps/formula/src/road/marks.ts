/** Large arrows across the run-off, one behind the other in three colours, that point the way the cars go. */
import type { Rgb } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import type { Stage } from "../part";
import { SURFACES } from "../surfaces";
import type { Painted } from "./lay";
import { sidesOf } from "./lay";
import { GROUND } from "./surfaces";

/** As `Painted`, metres beyond the road's edge. */
export type Marked = Painted;

/** Metres: from arrow to arrow, how thick each is, and how far its tip is ahead of its ends for a metre of half its width. */
const [APART, THICK, POINT] = [5.2, 2.5, 0.62];
/** Over the asphalt; its own mesh cuts corners of a few millimetres on the crest of a hill. */
const LIFT = 0.022;
/** Metres between two points across: the asphalt's own mesh bends there, too. */
const FINE = 1;

/** One mesh per colour, xyz normal uv. */
export function layMarks(
  road: Road,
  places: readonly Marked[],
  colours: number,
): { vertices: number[]; indices: number[] }[] {
  const sides = sidesOf(road);
  const out = Array.from({ length: colours }, () => ({
    vertices: [] as number[],
    indices: [] as number[],
  }));
  for (const {
    from,
    to,
    side,
    out: [near, far],
  } of places) {
    const right = side === "right";
    const wide = far - near;
    const tip = (POINT * wide) / 2;
    const n = Math.max(2, Math.ceil(wide / 2 / FINE) * 2);
    for (let k = 0; from + k * APART + THICK + tip <= to; k++) {
      const { vertices, indices } = out[k % colours]!;
      const first = vertices.length / 8;
      const ask = new Float32Array((n + 1) * 4);
      for (let i = 0; i <= n; i++) {
        const ahead = (1 - Math.abs((2 * i) / n - 1)) * tip;
        for (const row of [0, 1]) {
          const s = from + k * APART + ahead + row * THICK;
          // No further than the asphalt goes.
          const edge = sides.value(s, right, "width");
          const end = Math.max(
            edge + near,
            Math.min(edge + far, sides.value(s, right, "apron") - 0.3),
          );
          const d = edge + near + ((end - edge - near) * i) / n;
          ask.set([s, (right ? 1 : -1) * d], (i * 2 + row) * 2);
        }
      }
      const found = road.at(ask);
      const stride = found.length / (ask.length / 2);
      for (let v = 0; v < ask.length / 2; v++) {
        const [x, y, z, nx, ny, nz] = found.subarray(v * stride, v * stride + 6);
        vertices.push(x!, y! + LIFT, z!, nx!, ny!, nz!, x!, z!);
      }
      for (let i = 0; i < n; i++) {
        const a = first + i * 2;
        // From above counter-clockwise on either side of the road.
        if (right) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  return out;
}

/** Red, white and blue, dull from the sun: times the concrete's own colour. */
const COLOURS: readonly Rgb[] = [
  [0.95, 0.07, 0.06],
  [1.5, 1.48, 1.42],
  [0.05, 0.16, 0.6],
];

export function createMarks({ engine, road, circuit }: Stage, places: readonly Marked[]): void {
  const colours = circuit.look?.arrows ?? COLOURS;
  const once = engine.createTransforms(1);
  once.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  layMarks(road, places, COLOURS.length).forEach(({ vertices, indices }, i) => {
    if (!indices.length) return;
    engine.addBatch({
      mesh: engine.addMesh({
        vertices: new Float32Array(vertices),
        indices: new Uint32Array(indices),
      }),
      material: engine.addMaterial({
        baseColor: [...colours[i]!],
        roughness: 0.85,
        layer: SURFACES["concrete"]!,
        tiling: 1 / GROUND.layers["concrete"]!,
        porosity: 0.5,
      }),
      transforms: once,
      instances: new Uint32Array([0]),
      castsShadow: false,
    });
  });
}
