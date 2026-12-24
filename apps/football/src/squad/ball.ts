/** The ball: 32 panels, black and white for now. Owner: `players`. */
import { Match } from "@vektor/football-wasm";
import { Mesher, type V3, unit } from "@vektor/shell";
import type { Stage } from "../part";

const R = 0.11;
export function createBall({ engine, seen }: Stage): {
  /** `carry`: where hands hold it (x, y, z) and how surely, 0..1. */
  update(carry: ArrayLike<number>): void;
} {
  const [white, black] = [new Mesher(), new Mesher()];
  const [rows, cols] = [32, 48];
  const g = (1 + Math.sqrt(5)) / 2;
  const corners: V3[] = [-1, 1]
    .flatMap((a) =>
      [-g, g].flatMap((b): V3[] => [
        [0, a, b],
        [a, b, 0],
        [b, 0, a],
      ]),
    )
    .map(unit);
  const at = (i: number, j: number): V3 => {
    const [t, p] = [(i / rows) * Math.PI, (j / cols) * Math.PI * 2];
    return [Math.sin(t) * Math.cos(p) * R, Math.cos(t) * R, Math.sin(t) * Math.sin(p) * R];
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const face = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const middle = unit(at(i + 0.5, j + 0.5));
      const spot = corners.some(
        (c) => c[0] * middle[0] + c[1] * middle[1] + c[2] * middle[2] > 0.93,
      );
      (spot ? black : white).face(face, middle);
    }
  const transforms = engine.createTransforms(1);
  for (const [mesher, tone] of [
    [white, 0.85],
    [black, 0.03],
  ] as const)
    engine.addBatch({
      mesh: engine.addMesh(mesher.build(40)),
      material: engine.addMaterial({ baseColor: [tone, tone, tone], roughness: 0.4 }),
      transforms,
      instances: new Uint32Array([0]),
    });
  const m = new Float32Array(16);
  m[15] = 1;
  return {
    update(carry) {
      const f = seen.floats;
      const x = f[Match.rot]!;
      const y = f[Match.rot + 1]!;
      const z = f[Match.rot + 2]!;
      const w = f[Match.rot + 3]!;
      m[0] = 1 - 2 * (y * y + z * z);
      m[1] = 2 * (x * y + z * w);
      m[2] = 2 * (x * z - y * w);
      m[4] = 2 * (x * y - z * w);
      m[5] = 1 - 2 * (x * x + z * z);
      m[6] = 2 * (y * z + x * w);
      m[8] = 2 * (x * z + y * w);
      m[9] = 2 * (y * z - x * w);
      m[10] = 1 - 2 * (x * x + y * y);
      for (let c = 0; c < 3; c++)
        m[12 + c] = f[Match.pos + c]! + (carry[c]! - f[Match.pos + c]!) * carry[3]!;
      transforms.write(m);
    },
  };
}
