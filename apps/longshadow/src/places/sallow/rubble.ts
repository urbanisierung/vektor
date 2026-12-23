/** Stones and clods between the great rocks. They hang with them, and come down with them. */
import type { Engine, MeshData } from "@vektor/engine";
import {
  EastLook,
  HELD_STRIDE,
  Thing,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { material, type Stuff } from "../kit";
import { boulder, luck } from "../kit/ruin";
import { Stock } from "../kit/stock";

/** Stones around each rock, and shapes of one stone. */
const EACH = 64;
const SHAPES = 2;

const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function createRubble(engine: Engine, sim: Sim, valley: Valley, stuff: Stuff): Part {
  const { held, side, spacing, heights } = valley;
  const ground = (x: number, z: number): number => {
    const [i, j] = [x, z].map((v) => Math.round(v / spacing + (side - 1) / 2)) as [number, number];
    return heights[j * side + i]!;
  };
  const rocks: number[] = [];
  for (let i = 0; i * HELD_STRIDE < held.length; i++)
    if (held[i * HELD_STRIDE + 8] === EastLook.slide) rocks.push(i);
  const count = rocks.length * EACH;
  const transforms = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  // Where each hangs, from the middle of its rock, and its size.
  const offsets = new Float32Array(count * 4);
  const where = (thing: number): V3 =>
    [1, 2, 3].map((k) => held[thing * HELD_STRIDE + k]!) as unknown as V3;
  rocks.forEach((thing, r) => {
    const size = held[thing * HELD_STRIDE + 5]!;
    // Every second stone lies on the way to another rock, so that they read as one wave and not as single boulders.
    const next = rocks
      .filter((other) => other !== thing)
      .toSorted((a, b) => apart(where(thing), where(a)) - apart(where(thing), where(b)));
    for (let k = 0; k < EACH; k++) {
      const n = r * EACH + k;
      const a = luck(n, 51) * Math.PI * 2;
      const far = size * (0.45 + 0.55 * luck(n, 52));
      // More below than above: that is where it had broken away.
      let at: V3 = [Math.sin(a) * far, size * (0.35 - 1.05 * luck(n, 53)), Math.cos(a) * far];
      if (k % 4 > 0) {
        const to = where(next[k % 5]!);
        const t = 0.15 + 0.8 * luck(n, 56);
        const wide = 2.4 + size * 0.25;
        at = to.map(
          (v, c) => (v - where(thing)[c]!) * t + wide * (luck(n, 57 + c) + luck(n, 61 + c) - 1),
        ) as unknown as V3;
      }
      offsets.set([...at, 0.14 + 1.9 * luck(n, 54) ** 3], n * 4);
      const s = offsets[n * 4 + 3]!;
      const [sin, cos] = [Math.sin(a * 7) * s, Math.cos(a * 7) * s];
      matrices.set([cos, 0, -sin, 0, 0, s * 0.8, 0, 0, sin, 0, cos, 0, 0, 0, 0, 1], n * 16);
    }
  });
  const id = material(engine, "east rubble stones", { ...stuff, tiling: stuff.tiling! * 2 });
  for (let shape = 0; shape < SHAPES; shape++)
    engine.addBatch({
      mesh: engine.addMesh(boulder([0.5, 0.5, 0.5], shape * 5 + 2.3, 3) as MeshData),
      material: id,
      transforms,
      instances: Uint32Array.from(
        { length: Math.floor(count / SHAPES) },
        (_, i) => i * SHAPES + shape,
      ),
      far: 400,
    });
  // Dust that never settled: one cloud of specks around each rock, stretched to its size.
  const specks = new Stock();
  for (let i = 0; i < 260; i++) {
    const r = 0.45 + 0.75 * luck(i, 71) ** 2;
    const [a, y] = [luck(i, 72) * Math.PI * 2, 2 * luck(i, 73) - 1.3];
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    const p: V3 = [Math.sin(a) * flat * r, y * r, Math.cos(a) * flat * r];
    const d = 0.002 + 0.007 * luck(i, 74) ** 3;
    const corners: V3[] = [
      [p[0] + d, p[1], p[2]],
      [p[0] - d, p[1] + d * 0.4, p[2] + d],
      [p[0], p[1] + d * 1.5, p[2] - d * 0.4],
    ];
    for (const face of [corners, corners.toReversed()]) specks.sheet(face, [1, 0, 0], [0, 1, 0], 1);
  }
  const clouds = engine.createTransforms(rocks.length);
  const around = new Float32Array(rocks.length * 16);
  engine.addBatch({
    mesh: engine.addMesh(specks.build()),
    material: material(engine, "sallow dust", { baseColor: [0.3, 0.27, 0.23], roughness: 1 }),
    transforms: clouds,
    instances: Uint32Array.from(rocks, (_, i) => i),
    castsShadow: false,
    far: 220,
  });
  let last = -1;
  return {
    update() {
      // Nothing moves for most of the game.
      const progress = sim.floats[THINGS_AT + rocks[0]! * THING_STRIDE + Thing.progress]!;
      let sum = 0;
      for (const thing of rocks)
        sum += sim.floats[THINGS_AT + thing * THING_STRIDE + Thing.progress]!;
      if (sum === last && progress >= 0) return;
      last = sum;
      for (let r = 0; r < rocks.length; r++) {
        const at = THINGS_AT + rocks[r]! * THING_STRIDE;
        const done = sim.floats[at + Thing.progress]!;
        // The specks come down too.
        const wide = held[rocks[r]! * HELD_STRIDE + 5]! * 1.3 * Math.max(0.001, 1 - done);
        around[r * 16] = around[r * 16 + 5] = around[r * 16 + 10] = wide;
        for (let c = 0; c < 3; c++) around[r * 16 + 12 + c] = sim.floats[at + c]!;
        around[r * 16 + 15] = 1;
        for (let k = 0; k < EACH; k++) {
          const n = r * EACH + k;
          for (let c = 0; c < 3; c++)
            matrices[n * 16 + 12 + c] = sim.floats[at + c]! + offsets[n * 4 + c]!;
          if (done <= 0) continue;
          // Each stone falls to the ground under it, some sooner than their rock.
          const o = n * 16 + 12;
          const floor = ground(matrices[o]!, matrices[o + 2]!) + 0.25 * offsets[n * 4 + 3]!;
          const fallen = Math.min(1, done * (1 + 0.5 * luck(n, 63))) ** 2;
          matrices[o + 1] = Math.max(floor, matrices[o + 1]! + (floor - matrices[o + 1]!) * fallen);
        }
      }
      transforms.write(matrices);
      clouds.write(around);
    },
  };
}
