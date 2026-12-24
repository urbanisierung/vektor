/** The lost minutes of all places: minute hands of brass that turn slowly in the air until somebody finds them. */
import type { Engine } from "@vektor/engine";
import { Flag, flag, PART_STRIDE, PartKind, type Valley } from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { Stock } from "./index";

const ring = (n: number, r: number): V3 => {
  const a = (n / 20) * Math.PI * 2;
  return [Math.sin(a) * r, -0.055 - Math.cos(a) * r, 0];
};

/** A hand of 30 cm with its ring below, thin as a knife. */
function hand(): Stock {
  const stock = new Stock();
  const thick = 0.006;
  const edge: V3[] = [
    [0, -0.02, 0],
    [0.016, 0.03, 0],
    [0.009, 0.1, 0],
    [0.02, 0.13, 0],
    [0, 0.24, 0],
    [-0.02, 0.13, 0],
    [-0.009, 0.1, 0],
    [-0.016, 0.03, 0],
  ];
  for (const side of [1, -1])
    for (let i = 0; i < edge.length; i++) {
      const [a, b] = [edge[i]!, edge[(i + 1) % edge.length]!];
      const middle: V3 = [0, (a[1] + b[1]) / 2, side * thick];
      const points = side > 0 ? [a, b, middle] : [b, a, middle];
      stock.face(points, [
        [0, 0],
        [1, 0],
        [0, 1],
      ]);
    }
  for (let n = 0; n < 20; n++)
    stock.beam(ring(n, 0.036), ring(n + 1, 0.036), 0.009, 0.009, 1, 0.002);
  return stock;
}

export function createMinutes(engine: Engine, sim: Sim, { parts }: Valley): Part {
  const found: { flag: number; at: V3 }[] = [];
  for (let i = 0; i < parts.length; i += PART_STRIDE)
    if (parts[i] === PartKind.minute)
      found.push({
        flag: Flag.MINUTES + parts[i + 9]!,
        at: [parts[i + 2]!, parts[i + 3]! + 0.62, parts[i + 4]!],
      });
  if (found.length === 0) return { update() {} };
  const transforms = engine.createTransforms(found.length);
  const matrices = new Float32Array(found.length * 16);
  engine.addBatch({
    mesh: engine.addMesh(hand().build()),
    material: engine.addMaterial({ baseColor: [0.86, 0.62, 0.26], roughness: 0.22, metallic: 1 }),
    transforms,
    instances: Uint32Array.from(found, (_, i) => i),
    far: 90,
  });
  return {
    update(_, time) {
      matrices.fill(0);
      for (let i = 0; i < found.length; i++) {
        const { flag: taken, at } = found[i]!;
        if (flag(sim, taken)) continue;
        // One turn in a minute would be too slow to see that it moves.
        const [s, c] = [Math.sin(time * 0.7 + i), Math.cos(time * 0.7 + i)];
        const o = i * 16;
        matrices[o] = matrices[o + 10] = c * 1.3;
        matrices[o + 2] = -s * 1.3;
        matrices[o + 8] = s * 1.3;
        matrices[o + 5] = 1.3;
        matrices[o + 12] = at[0];
        matrices[o + 13] = at[1] + 0.03 * Math.sin(time * 1.3 + i);
        matrices[o + 14] = at[2];
        matrices[o + 15] = 1;
      }
      transforms.write(matrices);
    },
  };
}
