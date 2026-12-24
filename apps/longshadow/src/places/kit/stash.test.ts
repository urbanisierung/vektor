import type { Engine } from "@vektor/engine";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { createStash, mostAtOnce, type Shelf, wanted } from "./stash";

const mesh = (n: number) => ({
  vertices: new Float32Array(n * 24).fill(n),
  indices: new Uint32Array([0, 1, 2]),
});
/** Remembers which meshes and batches are there. */
function fake() {
  const meshes = new Map<number, ReturnType<typeof mesh>>();
  const batches = new Set<{ visible: boolean }>();
  let next = 0;
  const engine = {
    camera: { position: new Float32Array(3) },
    addMesh: (data: ReturnType<typeof mesh>) => (meshes.set(next, data), next++),
    removeMesh: (id: number) => void meshes.delete(id),
    addBatch: () => {
      const batch = { visible: true };
      batches.add(batch);
      return batch;
    },
    removeBatch: (batch: { visible: boolean }) => void batches.delete(batch),
    reserveMeshes: vi.fn(),
  };
  return { engine: engine as unknown as Engine, meshes, batches, reserve: engine.reserveMeshes };
}
const stored = new Map<string, ArrayBuffer>();
let broken = false;
const shelf: Shelf = {
  async put(key, data) {
    if (broken) throw new Error("full");
    stored.set(key, data.slice(0));
  },
  get: async (key) => stored.get(key),
};
beforeEach(() => {
  stored.clear();
  broken = false;
});
const piece = { material: 0, transforms: {}, instances: new Uint32Array(1) } as never;

test("shapes are fetched before they show, and do not flicker at the border", () => {
  expect(wanted(185, 130, false)).toBe(true);
  expect(wanted(200, 130, false)).toBe(false);
  expect(wanted(200, 130, true)).toBe(true);
  expect(wanted(260, 130, true)).toBe(false);
});

const at = (x: number, bytes: number) => ({ at: [x, 0, 0] as const, far: 100, bytes });
test("room is kept for the most that can be near at once", () => {
  expect(mostAtOnce([at(0, 5), at(150, 7), at(5000, 9)])).toBe(12);
  expect(mostAtOnce([])).toBe(0);
});

test.each([false, true])("shapes come and go with the camera, storage broken: %s", async (bad) => {
  broken = bad;
  const { engine, meshes, batches, reserve } = fake();
  const stash = createStash(engine, shelf);
  const standIn = { visible: true };
  stash.keep(
    [500, 0, 0],
    130,
    [1, 2].map((n) => ({ data: mesh(n), piece })),
    [standIn],
  );
  await stash.ready();
  expect(reserve).toHaveBeenCalledOnce();
  await stash.settle();
  expect([meshes.size, batches.size, standIn.visible]).toEqual([0, 0, true]);

  engine.camera.position[0] = 400;
  await stash.settle();
  expect([...meshes.values()]).toEqual([mesh(1), mesh(2)]);
  expect([batches.size, standIn.visible]).toEqual([2, false]);

  engine.camera.position[0] = 0;
  await stash.settle();
  expect([meshes.size, batches.size, standIn.visible]).toEqual([0, 0, true]);
});

test("what is lost from storage leaves the far shapes", async () => {
  const { engine, batches } = fake();
  const stash = createStash(engine, shelf);
  const standIn = { visible: true };
  stash.keep([0, 0, 0], 130, [{ data: mesh(1), piece }], [standIn]);
  await stash.ready();
  stored.clear();
  await stash.settle();
  expect([batches.size, standIn.visible]).toEqual([0, true]);
});

test("nothing is added for a place she has left meanwhile", async () => {
  const { engine, batches } = fake();
  const stash = createStash(engine, shelf);
  stash.keep([0, 0, 0], 130, [{ data: mesh(1), piece }], []);
  await stash.ready();
  const coming = stash.settle();
  engine.camera.position[0] = 900;
  await coming;
  expect(batches.size).toBe(0);
});
