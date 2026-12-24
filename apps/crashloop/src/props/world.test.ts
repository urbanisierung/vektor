import type { Batch, BatchDesc, Engine, Material, MeshData, Picture } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { areaOf, roomOf, type V3 } from "../building/plan";
import type { Placed } from "./placed";
import type { Drawing } from "./types";
import { SLOTS } from "./sheets";
import { createPainter } from "./painter";
import { planProps } from "./plan";
import { createPropsWorld } from "./world";

/** An engine that only remembers what it was given. */
function fake() {
  const batches: (BatchDesc & Batch)[] = [];
  const meshes: MeshData[] = [];
  const materials: Material[] = [];
  const pictures = new Set<Picture>();
  const engine = {
    context: { quality: { tier: "high" } },
    createTransforms: () => ({ write() {} }),
    addMesh: (m: MeshData) => meshes.push(m) - 1,
    addMaterial: (m: Material) => materials.push(m) - 1,
    addBatch(desc: BatchDesc) {
      const batch = { ...desc, visible: true };
      batches.push(batch);
      return batch;
    },
    createPicture(width: number, height: number) {
      const picture = { width, height, update() {}, destroy: () => void pictures.delete(picture) };
      pictures.add(picture);
      return picture;
    },
    setPicture: (id: number, picture: Picture) => void (materials[id]!.picture = picture),
  };
  return { engine: engine as unknown as Engine, batches, meshes, materials, pictures };
}

const context = { reset() {}, scale() {} };
const canvas = (width: number, height: number) =>
  ({ width, height, getContext: () => context }) as unknown as OffscreenCanvas;

/** A spot in the middle of the spine, so that eye and sheets share a room. */
const spine = areaOf("spine");
const [mx, my, mz] = [
  (spine.min[0] + spine.max[0]) / 2,
  spine.min[1] + 1.6,
  (spine.min[2] + spine.max[2]) / 2,
];
const eye = [mx, my, mz];
const ahead = [0, 0, -1];

const painted: string[] = [];
const drawing = (name: string, live?: number): Drawing => ({
  width: 300,
  height: 200,
  ...(live && { live }),
  paint: () => void painted.push(name),
});

/** A sheet `away` metres ahead of the eye, facing it. */
const note = (id: string, away: number, extra: Partial<Placed> = {}, d = drawing(id)): Placed => ({
  id,
  prop: { id, kind: "letter", place: "desk", where: "shelf" },
  area: "spine",
  matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, mx, my, mz - away, 1],
  flat: { drawing: d, finish: "paper" },
  min: [mx - 0.15, my - 0.1, mz - away],
  max: [mx + 0.15, my + 0.1, mz - away],
  ...extra,
});

function build(items: Placed[], still = false) {
  painted.length = 0;
  const parts = fake();
  let clock = 0;
  const { plan, brushes } = planProps(items);
  const now = () => (clock += 0.01);
  const world = createPropsWorld(parts.engine, plan, createPainter(brushes, canvas), {
    still,
    now,
  });
  const run = (frames: number, look: V3 | number[] = ahead) => {
    for (let i = 0; i < frames; i++) world.update(1 / 60, eye, look);
  };
  const width = (material: number) => parts.materials[material]!.picture!.width;
  return { ...parts, world, run, width };
}

const box = (): Placed["model"] => {
  const mesher = new Mesher();
  mesher.box([0, 0, 0], [0.1, 0.1, 0.1]);
  return { parts: new Map([["oak", mesher]]), sheets: [], size: [0.2, 0.2, 0.2] };
};
const thing = (id: string, x: number, from?: string): Placed => ({
  id,
  area: "spine",
  ...(from && { from }),
  matrix: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, x, 1, 2, 1],
  model: box(),
  min: [x - 0.1, 0.9, 1.9],
  max: [x + 0.1, 1.1, 2.1],
});

test("furniture is merged by room and finish, and what comes later is its own", () => {
  const { batches, meshes, world, run } = build([
    thing("a", 3),
    thing("b", 5),
    thing("c", 7, "first-day"),
  ]);
  run(1);
  expect(batches).toHaveLength(2);
  expect(batches.map((b) => b.room)).toEqual([roomOf("spine"), roomOf("spine")]);
  const xs = meshes[0]!.vertices.filter((_, i) => i % 8 === 0);
  expect([Math.min(...xs), Math.max(...xs)].map((x) => x.toFixed(1))).toEqual(["2.9", "5.1"]);
  expect(Math.max(...meshes[0]!.indices)).toBe(meshes[0]!.vertices.length / 8 - 1);
  expect(batches.map((b) => b.visible)).toEqual([true, false]);
  world.show(new Set(["first-day"]));
  expect(batches[1]!.visible).toBe(true);
});

test("one paint per frame: thumbnails first, then sharp ones for what is near", () => {
  const { run, width } = build([note("near", 1), note("far", 8)]);
  run(1);
  expect(painted).toEqual(["near"]);
  run(10);
  expect(painted).toEqual(["near", "near", "far"]);
  expect(width(0)).toBeGreaterThan(width(1));
});

test("what is hidden or too far is never painted", () => {
  const later = note("later", 1, { from: "first-day" });
  const { run, world, batches } = build([later, note("away", 25)]);
  run(10);
  expect(painted).toEqual([]);
  expect(batches[0]!.visible).toBe(false);
  expect(world.inspect(eye, ahead)).toBeNull();
  world.show(new Set(["first-day"]));
  run(10);
  expect(painted).toEqual(["later", "later"]);
  expect(world.inspect(eye, ahead)).toMatchObject({ id: "later" });
});

test("only a few stay sharp, and reading them does not swap them", () => {
  const items = Array.from({ length: SLOTS + 4 }, (_, i) => note(`n${i}`, 1 + i * 0.01));
  const { run, pictures, width, world } = build(items);
  run(60);
  expect(pictures.size).toBe(2 * SLOTS + 4);
  expect(width(0)).toBeGreaterThan(width(SLOTS + 3));
  run(60);
  expect(painted).toHaveLength(2 * SLOTS + 4);
  world.show(new Set());
});

/** Like `note`, behind the eye and turned to face it. */
const behind = (id: string, away: number) =>
  note(id, away, { matrix: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, mx, my, mz + away, 1] });

test("turning round, those behind the back make way", () => {
  const names = Array.from({ length: SLOTS }, (_, i) => i);
  const { run, width, pictures } = build([
    ...names.map((i) => note(`a${i}`, 1 + i * 0.01)),
    ...names.map((i) => behind(`b${i}`, 1 + i * 0.01)),
  ]);
  run(60);
  expect(width(0)).toBeGreaterThan(width(SLOTS));
  run(80, [0, 0, 1]);
  expect(width(SLOTS)).toBeGreaterThan(width(0));
  expect(pictures.size).toBe(3 * SLOTS);
});

test("screens repaint in their time while they are seen", () => {
  const { run } = build([note("tv", 3, {}, drawing("tv", 0.5))]);
  run(60);
  const first = painted.length;
  run(90);
  expect(painted.length - first).toBeGreaterThanOrEqual(2);
  expect(painted.length - first).toBeLessThanOrEqual(3);
  const unseen = painted.length;
  run(90, [0, 0, 1]);
  expect(painted).toHaveLength(unseen);
});

test("a still paints everything around at once", () => {
  const { run, width } = build([note("near", 1), note("far", 8), note("gone", 40)], true);
  run(1);
  expect(painted).toEqual(["near", "far", "near"]);
  expect(width(0)).toBeGreaterThan(width(1));
});
