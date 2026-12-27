/** Trees, boulders and bushes of all islands. Those of a sunken island have no place yet. */
import type { Engine, Material, MaterialId, MeshData } from "@vektor/engine";
import { isLean } from "@vektor/engine";
import { GROUND, growBoulder, growBush, growTree, type TreeKind } from "@vektor/plants";
import type { Land } from "./sites";
import { createSlots, type Slots } from "./slots";
import { layer } from "./surfaces";

/** Metres where each level of detail ends; beyond the last one trees are pictures. */
const TREE = [22, 55, 130];
const BUSH = [16, 40, 130];
const ROCK = [18, 55, 500];
/** Places of one island: `island` in sites.ts makes no more. */
const TREES = 46;
const ROCKS = 40;
const BUSHES = 30;

const SWAY = [0.22, 0.16];
const wood = (kind: number): Material => ({
  baseColor: kind ? [1, 1, 1] : [0.8, 0.8, 0.78],
  layer: layer(kind ? "pinebark" : "beechbark"),
  roughness: 1,
  sway: SWAY[kind]!,
});
const leaves = (kind: number): Material => ({
  baseColor: [1, 1, 1],
  layer: layer("twigs"),
  roughness: 1,
  cutout: 0.5,
  translucency: kind ? 0.5 : 1.1,
  sway: SWAY[kind]!,
});

export interface Plants {
  /** `sunk`: metres that the island still is under its place. */
  put(slot: number, land: Land, sunk: number): void;
  clear(slot: number): void;
  flush(): void;
}

/** `lands`: how many islands there can be, the lighthouse's among them. */
export function createPlants(engine: Engine, lands: number): Plants {
  const lean = isLean(engine.context.quality.tier);
  const shapes = lean ? 2 : 3;
  const levels = (
    slots: Slots,
    instances: Uint32Array<ArrayBuffer>,
    meshes: readonly (MeshData | null)[],
    ends: readonly number[],
    material: MaterialId,
  ) => {
    let first;
    meshes.forEach((data, i) => {
      if (!data || ends[i] === undefined) return;
      const mesh = engine.addMesh(data);
      first ??= { mesh, material };
      engine.addBatch({
        mesh,
        material,
        transforms: slots.transforms,
        instances,
        near: ends[i - 1] ?? 0,
        far: ends[i]!,
      });
    });
    return first as { mesh: ReturnType<Engine["addMesh"]>; material: MaterialId } | undefined;
  };

  // A place belongs to a kind and a shape for good, half of them pines: which tree takes it is up to `put`.
  const kinds = [1, 1, 0];
  const trees = createSlots(engine, lands * TREES);
  const kindOf = (i: number): number => kinds[i % kinds.length]!;
  for (const kind of [0, 1]) {
    const [bark, crown] = [engine.addMaterial(wood(kind)), engine.addMaterial(leaves(kind))];
    for (let shape = 0; shape < shapes; shape++) {
      const mine = trees.all.filter(
        (i) => kindOf(i) === kind && Math.floor(i / kinds.length) % shapes === shape,
      );
      const tree = growTree(kind as TreeKind, shape);
      const parts = [
        levels(
          trees,
          mine,
          tree.levels.map((l) => l.wood),
          TREE,
          bark,
        ),
        levels(
          trees,
          mine,
          tree.levels.map((l) => l.leaves),
          TREE,
          crown,
        ),
      ].filter((p) => p !== undefined);
      engine.addImpostor({
        parts,
        transforms: trees.transforms,
        instances: mine,
        near: TREE.at(-1)!,
      });
    }
  }

  const rocks = createSlots(engine, lands * ROCKS);
  const stone = engine.addMaterial({
    baseColor: [0.8, 0.8, 0.82],
    roughness: 1,
    layer: layer("limestone"),
    tiling: 1 / GROUND.layers["limestone"]!,
  });
  for (let shape = 0; shape < 3; shape++)
    levels(
      rocks,
      rocks.all.filter((i) => i % 3 === shape),
      growBoulder(shape),
      ROCK,
      stone,
    );

  const bushes = createSlots(engine, lands * BUSHES);
  const twigs = engine.addMaterial({
    baseColor: [0.9, 1, 0.9],
    layer: layer("brush"),
    roughness: 1,
    cutout: 0.5,
    translucency: 0.7,
    sway: 3,
  });
  const stems = engine.addMaterial({ ...wood(1), sway: 3 });
  for (let shape = 0; shape < 2; shape++) {
    const mine = bushes.all.filter((i) => i % 2 === shape);
    const bush = growBush(shape);
    levels(
      bushes,
      mine,
      bush.levels.map((l) => l.leaves),
      BUSH,
      twigs,
    );
    levels(
      bushes,
      mine,
      bush.levels.map((l) => l.wood),
      BUSH,
      stems,
    );
  }

  return {
    put(slot, land, sunk) {
      const queues = [0, 1].map((kind) => land.trees.filter((t) => t.kind === kind));
      for (let i = slot * TREES; i < (slot + 1) * TREES; i++) {
        const t = queues[kindOf(i)]!.pop();
        if (t) trees.put(i, t.x, t.y - 0.15 - sunk, t.z, t.yaw, t.scale);
        else trees.clear(i);
      }
      for (let k = 0; k < ROCKS; k++) {
        const r = land.rocks[k];
        if (r) rocks.put(slot * ROCKS + k, r.x, r.y - sunk, r.z, r.yaw, r.scale);
        else rocks.clear(slot * ROCKS + k);
      }
      for (let k = 0; k < BUSHES; k++) {
        // Beside trees and boulders, as in every hedge.
        const by = k % 2 ? land.rocks[k >> 1] : land.trees[k >> 1];
        const i = slot * BUSHES + k;
        if (!by) {
          bushes.clear(i);
          continue;
        }
        const [x, z] = [by.x + Math.cos(by.yaw) * 1.7, by.z + Math.sin(by.yaw) * 1.7];
        const y = land.height(x, z);
        if (y > 2) bushes.put(i, x, y - 0.05 - sunk, z, by.yaw, 0.7 + 0.5 * by.scale);
        else bushes.clear(i);
      }
    },
    clear(slot) {
      for (let k = 0; k < TREES; k++) trees.clear(slot * TREES + k);
      for (let k = 0; k < ROCKS; k++) rocks.clear(slot * ROCKS + k);
      for (let k = 0; k < BUSHES; k++) bushes.clear(slot * BUSHES + k);
    },
    flush() {
      trees.flush();
      rocks.flush();
      bushes.flush();
    },
  };
}
