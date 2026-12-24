/** The pitch: turf, lines, goals. Now flat colours; workstream `turf` makes the grass, `stadium` the goals and nets. */
import { Mesher } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";

export const HALF_LENGTH = 52.5;
export const HALF_WIDTH = 34;
export const GOAL_HALF = 3.66;
export const GOAL_HEIGHT = 2.44;
const LINE = 0.12;

export function createPitch({ engine }: Stage): Part {
  const one = engine.createTransforms(1);
  one.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const put = (mesher: Mesher, material: Parameters<typeof engine.addMaterial>[0]): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesher.build(30)),
      material: engine.addMaterial(material),
      transforms: one,
      instances: new Uint32Array([0]),
    });
  };
  const grass = { roughness: 1, layer: SURFACES["turf"]!, tiling: 0.5 };
  // Mown in 18 stripes, light and dark in turn.
  const [light, dark, around] = [new Mesher(), new Mesher(), new Mesher()];
  const stripe = HALF_LENGTH / 9;
  for (let i = 0; i < 18; i++) {
    const x = -HALF_LENGTH + (i + 0.5) * stripe;
    (i % 2 ? light : dark).box([x, -0.1, 0], [stripe / 2, 0.1, HALF_WIDTH + 3]);
  }
  for (const s of [-1, 1]) {
    around.box([s * (HALF_LENGTH + 4), -0.1, 0], [4, 0.1, HALF_WIDTH + 8]);
    around.box([0, -0.1, s * (HALF_WIDTH + 5.5)], [HALF_LENGTH, 0.1, 2.5]);
  }
  put(light, { ...grass, baseColor: [0.1, 0.24, 0.045] });
  put(dark, { ...grass, baseColor: [0.07, 0.18, 0.032] });
  put(around, { ...grass, baseColor: [0.08, 0.2, 0.038] });

  const lines = new Mesher();
  const flat = (x: number, z: number, hx: number, hz: number): void =>
    lines.box([x, 0.003, z], [hx, 0.003, hz]);
  const arc = (x: number, z: number, r: number, from: number, to: number): void => {
    const n = Math.ceil(((to - from) * r) / 0.5);
    for (let i = 0; i < n; i++) {
      const a = from + ((i + 0.5) / n) * (to - from);
      const half = ((to - from) * r) / n / 2 + 0.01;
      lines.box([x + Math.cos(a) * r, 0.003, z + Math.sin(a) * r], [LINE / 2, 0.003, half], 0, -a);
    }
  };
  flat(0, 0, LINE / 2, HALF_WIDTH);
  arc(0, 0, 9.15, 0, Math.PI * 2);
  arc(0, 0, 0.12, 0, Math.PI * 2);
  for (const s of [-1, 1]) {
    flat(0, s * HALF_WIDTH, HALF_LENGTH, LINE / 2);
    flat(s * HALF_LENGTH, 0, LINE / 2, HALF_WIDTH);
    for (const [deep, half] of [
      [16.5, 20.16],
      [5.5, 9.16],
    ] as const) {
      flat(s * (HALF_LENGTH - deep), 0, LINE / 2, half);
      for (const t of [-1, 1]) flat(s * (HALF_LENGTH - deep / 2), t * half, deep / 2, LINE / 2);
    }
    const spot = s * (HALF_LENGTH - 11);
    arc(spot, 0, 0.1, 0, Math.PI * 2);
    const open = Math.acos(5.5 / 9.15);
    const middle = s > 0 ? Math.PI : 0;
    arc(spot, 0, 9.15, middle - open, middle + open);
    for (const t of [-1, 1]) {
      const a = Math.atan2(-t, -s);
      arc(s * HALF_LENGTH, t * HALF_WIDTH, 1, a - Math.PI / 4, a + Math.PI / 4);
    }
  }
  put(lines, { baseColor: [0.8, 0.82, 0.78], roughness: 0.9 });

  const goals = new Mesher();
  for (const s of [-1, 1]) {
    const x = s * HALF_LENGTH;
    const [h, w] = [GOAL_HEIGHT + 0.06, GOAL_HALF + 0.06];
    for (const t of [-1, 1]) {
      goals.pipe(
        [
          [x, 0, t * w],
          [x, h, t * w],
        ],
        0.06,
        12,
      );
      goals.pipe(
        [
          [x, h, t * w],
          [x + s * 1.2, h, t * w],
          [x + s * 2, 0, t * w],
        ],
        0.025,
        8,
      );
    }
    goals.pipe(
      [
        [x, h, -w],
        [x, h, w],
      ],
      0.06,
      12,
    );
  }
  put(goals, { baseColor: [0.85, 0.85, 0.85], roughness: 0.35 });
  return { update() {} };
}
