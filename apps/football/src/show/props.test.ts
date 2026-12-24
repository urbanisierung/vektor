import type { BatchDesc, Engine, MeshData, Transforms } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { createProps } from "./props";
import type { SceneProps } from "./scenes";

/** An engine that only keeps what it is given. */
function fake(tier: "high" | "low") {
  const batches: BatchDesc[] = [];
  const meshes: MeshData[] = [];
  const writes = new Map<Transforms, Float32Array[]>();
  const engine = {
    context: { quality: { tier } },
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    addMaterial: () => 0,
    createTransforms: () => {
      const t = {
        write: (m: Float32Array) => writes.get(t as unknown as Transforms)!.push(m.slice()),
      };
      writes.set(t as unknown as Transforms, []);
      return t as unknown as Transforms;
    },
    addBatch: (desc: BatchDesc) => batches.push(desc),
  } as unknown as Engine;
  return { engine, batches, meshes, writes };
}
const none = (): SceneProps => ({
  cup: 0,
  cupAt: new Float32Array(3),
  podium: 0,
  winner: 0,
  confetti: 0,
  from: 5,
  coin: { shown: 0, at: new Float32Array(3), spin: 0 },
});
/** Matrices that draw something. */
const drawn = (m: Float32Array) => {
  let n = 0;
  for (let i = 15; i < m.length; i += 16) if (m[i] === 1) n++;
  return n;
};
const shown = (world: ReturnType<typeof fake>) =>
  [...world.writes.values()].reduce((n, w) => n + drawn(w.at(-1) ?? new Float32Array()), 0);

test.each([
  ["high", 1500],
  ["low", 400],
] as const)("tier %s: nothing unused is drawn, and %i pieces of confetti fall", (tier, pieces) => {
  const world = fake(tier);
  const props = createProps(world.engine, ["#ffd21f", "#1f6fff"]);
  const wants = none();
  props.update(wants, 0);
  expect(shown(world)).toBe(0);
  wants.cup = wants.podium = wants.coin.shown = 1;
  wants.cupAt.set([0, 1.6, -11]);
  wants.confetti = 1;
  props.update(wants, 7);
  // Confetti, cup, podium, the winner's strip, coin.
  expect(shown(world)).toBe(pieces + 4);
  for (const w of world.writes.values()) expect(w.at(-1)!.every(Number.isFinite)).toBe(true);
  const writes = () => [...world.writes.values()].reduce((n, w) => n + w.length, 0);
  Object.assign(wants, none());
  props.update(wants, 8);
  expect(shown(world)).toBe(0);
  const after = writes();
  props.update(wants, 9);
  expect(writes()).toBe(after);
});

test("the trophy is some 55 cm, held by its middle", () => {
  const world = fake("high");
  createProps(world.engine, ["#ffffff", "#000000"]);
  let low = 9;
  let top = -9;
  // The first three meshes are the trophy's.
  for (const mesh of world.meshes.slice(0, 3))
    for (let i = 1; i < mesh.vertices.length; i += 8) {
      low = Math.min(low, mesh.vertices[i]!);
      top = Math.max(top, mesh.vertices[i]!);
    }
  expect(top - low).toBeGreaterThan(0.5);
  expect(top - low).toBeLessThan(0.6);
  expect(low).toBeLessThan(-0.2);
});
