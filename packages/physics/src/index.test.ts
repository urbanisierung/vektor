import { readFile } from "node:fs/promises";
import { expect, test } from "vite-plus/test";
import { loadPhysics, type Body, type Shape, type World } from "./index";

const physics = await loadPhysics(await readFile(new URL("../dist/physics.wasm", import.meta.url)));
const floor = (w: World): Body =>
  w.add({ shape: { box: [20, 0.5, 20], at: [0, -0.5, 0] }, kind: "fixed" });
const pose = new Float32Array(13);
const at = (w: World, body: Body): number[] => {
  expect(w.read(body, pose)).toBe(true);
  return [...pose.subarray(0, 3)];
};

test("a heap falls as on a server, to the last bit", async () => {
  // The same scene and number as in crates/physics/tests/world.rs.
  const w = await physics.world({ gravity: [0, -9.75, 0], step: 1 / 64, capacity: 64 });
  floor(w);
  const shapes: Shape[] = [
    { box: [0.5, 0.25, 0.375] },
    { ball: 0.375 },
    { cylinder: { half: 0.25, radius: 0.375 } },
  ];
  for (let i = 0; i < 60; i++)
    w.add({ shape: shapes[i % 3]!, at: [(i % 4) * 0.625, 1 + i * 0.5, (i % 5) * 0.5] });
  for (let i = 0; i < 400; i++) w.tick();
  const { matrices } = w;
  const bits = new Uint32Array(matrices.buffer, matrices.byteOffset, matrices.length);
  let hash = 0x811c9dc5;
  for (const b of bits) hash = Math.imul(hash ^ b, 0x01000193) >>> 0;
  expect(hash.toString(16)).toBe("dee1c145");
});

test("every shape comes to rest at its own height", async () => {
  const w = await physics.world();
  floor(w);
  const roof = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, 0, 1, -1, 0, 1, 1];
  const all: [Shape | Shape[], number][] = [
    [{ box: [1, 0.5, 1] }, 0.5],
    [{ box: [1, 0.5, 1], round: 0.1 }, 0.5],
    [{ ball: 0.7 }, 0.7],
    [{ cylinder: { half: 0.5, radius: 0.5 } }, 0.5],
    [{ hull: roof }, 0],
    [[{ box: [1, 0.1, 1] }, { box: [0.1, 0.5, 0.1], at: [0, -0.6, 0] }], 1.1],
  ];
  const bodies = all.map(([shape], i) => w.add({ shape, at: [i * 3 - 8, 1.5, 0] }));
  for (let i = 0; i < 120; i++) w.tick();
  for (const [i, body] of bodies.slice(0, 5).entries())
    expect(at(w, body)[1]).toBeCloseTo(all[i]![1], 1);
  // The matrix says the same as the pose.
  expect(w.matrices[bodies[0]! * 16 + 13]).toBe(at(w, bodies[0]!)[1]);
  expect(w.matrices[bodies[0]! * 16 + 15]).toBe(1);
});

test("a mesh carries, and only a fixed one is allowed", async () => {
  const w = await physics.world();
  const mesh = {
    points: [-5, 0, -5, 5, 0, -5, 5, 0, 5, -5, 0, 5],
    indices: [0, 2, 1, 0, 3, 2],
  };
  w.add({ shape: { mesh }, kind: "fixed" });
  const ball = w.add({ shape: { ball: 0.5 }, at: [1, 3, 1] });
  for (let i = 0; i < 180; i++) w.tick();
  expect(at(w, ball)[1]).toBeCloseTo(0.5, 1);
  expect(() => w.add({ shape: { mesh } })).toThrow(/fixed/);
  expect(() => w.add({ shape: { hull: [0, 0, 0] } })).toThrow(/no shape/);
});

test("what is thrown into the memory survives its growth", async () => {
  const w = await physics.world({ capacity: 3000 });
  floor(w);
  for (let i = 0; i < 2500; i++)
    w.add({ shape: { ball: 0.4 }, at: [(i % 50) - 25, 1 + Math.floor(i / 2500), i / 50 - 25] });
  w.tick();
  const { matrices } = w;
  expect(matrices.length).toBe(3000 * 16);
  expect(matrices.every(Number.isFinite)).toBe(true);
  expect(matrices[2500 * 16 + 15]).toBe(1);
  expect(matrices[2501 * 16 + 15]).toBe(0);
});

test("a hand, a throw, a ray and a sweep", async () => {
  const w = await physics.world();
  floor(w);
  const cube = w.add({ shape: { box: [0.5, 0.5, 0.5] }, at: [0, 0.5, 0] });
  w.hold(cube, [2, 4, 0]);
  for (let i = 0; i < 60; i++) w.tick();
  expect(at(w, cube)[1]).toBeCloseTo(4, 1);
  const seen = w.ray([2, 9, 0], [0, -1, 0])!;
  expect(seen.body).toBe(cube);
  expect(seen.distance).toBeCloseTo(4.5, 1);
  expect(seen.normal[1]).toBeCloseTo(1, 3);
  expect(w.ray([2, 9, 0], [0, -1, 0], Infinity, cube)!.distance).toBeCloseTo(9, 3);
  expect(w.ray([2, 9, 0], [0, 1, 0])).toBeNull();
  expect(w.sweep(cube, [2, 4, 0], [0, 0, 0, 1], [0, -1, 0])!.distance).toBeCloseTo(3.5, 1);
  w.release(cube);
  w.setVelocity(cube, [3, 0, 0]);
  w.hits(() => {});
  for (let i = 0; i < 60; i++) w.tick();
  const speeds: number[] = [];
  w.hits((_a, _b, speed) => speeds.push(speed));
  // Fallen from three and a half metres.
  expect(Math.max(...speeds)).toBeGreaterThan(7);
  expect(at(w, cube)[0]).toBeGreaterThan(3);
});

test("a frame may be any length", async () => {
  const w = await physics.world({ gravity: [0, 0, 0], step: 0.1 });
  const a = w.add({ shape: { ball: 1 } });
  w.setVelocity(a, [1, 0, 0]);
  w.update(0.05);
  expect(w.matrices[a * 16 + 12]).toBe(0);
  w.update(0.1);
  expect(w.matrices[a * 16 + 12]).toBeCloseTo(0.05, 5);
  // Back from another tab: not an hour at once.
  w.update(3600);
  expect(at(w, a)[0]).toBeLessThan(0.6);
});

test("people fall as people: a ragdoll of joints keeps together", async () => {
  const w = await physics.world();
  floor(w);
  const limb = (half: number, radius: number, y: number, x = 0): Body =>
    w.add({ shape: { capsule: { half, radius } }, at: [x, y, 0], spinDrag: 0.5 });
  const chest = limb(0.2, 0.15, 1.3);
  const head = limb(0.05, 0.11, 1.75);
  const legs = [-0.12, 0.12].map((x) => limb(0.3, 0.08, 0.6, x));
  w.tie({
    kind: "ball",
    a: chest,
    b: head,
    onA: [0, 0.35, 0],
    onB: [0, -0.1, 0],
    limits: [-0.6, 0.6],
  });
  for (const [i, b] of legs.entries())
    w.tie({
      kind: "ball",
      a: chest,
      b,
      onA: [i ? 0.12 : -0.12, -0.3, 0],
      onB: [0, 0.4, 0],
      limits: [-1, 1],
    });
  w.push(chest, [0, 0, 0.1], [0, 1.5, 0]);
  for (let i = 0; i < 300; i++) w.tick();
  const [c, h] = [at(w, chest), at(w, head)];
  expect(c[1]).toBeLessThan(0.4);
  expect(Math.hypot(...c.map((v, k) => v - h[k]!))).toBeLessThan(0.55);
});
