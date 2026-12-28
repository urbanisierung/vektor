/** Trees, boulders and what grows and lies under them. Where trees and boulders stand comes from the sim. */
import {
  growBoulder,
  growBush,
  growFallenBranch,
  growFern,
  growStone,
  growTree,
  type Tree,
  type TreeKind,
} from "@vektor/plants";
import type { Engine, Material, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { Cover, PLANT_STRIDE, PlantKind, type Valley } from "@vektor/longshadow-wasm";
import type { Steps } from "../../steps";
import { SURFACES } from "../../surfaces";
import { GROUND } from "../ground";
import { type Spot, undergrowth, Under } from "./under";

const SHAPES = 3;
/** On phones: each shape of a tree is a mesh in three levels and 1.4 MB of pictures. */
const FEWER = 2;
/** Metres where each level of detail ends; beyond the last one trees are pictures. */
const TREE = [25, 60, 150];
const BOULDER = [18, 55, 700];

/** Trunk and crown of a tree bend together: metres at 10 m. */
const SWAY = [0.22, 0.16, 0.1, 0.5];
const LEAVES = [
  [1, 1, 1],
  [0.9, 1, 0.95],
  [1, 1, 1],
  [1.05, 1.05, 0.95],
] as const;
const BARK: readonly Material[] = [
  { baseColor: [0.8, 0.8, 0.78], layer: SURFACES["beechbark"]!, roughness: 1 },
  { baseColor: [1, 1, 1], layer: SURFACES["pinebark"]!, roughness: 1 },
  { baseColor: [0.75, 0.72, 0.7], layer: SURFACES["pinebark"]!, roughness: 1 },
  { baseColor: [0.6, 0.55, 0.48], layer: SURFACES["pinebark"]!, roughness: 1 },
];
/** Rime on dead wood that nothing moves. */
const RIME: Material = { baseColor: [1.5, 1.75, 2], layer: SURFACES["beechbark"]!, roughness: 0.8 };

const leaf = (layer: string, baseColor: Material["baseColor"], sway: number): Material => ({
  baseColor,
  layer: SURFACES[layer]!,
  roughness: 1,
  cutout: 0.5,
  translucency: 0.7,
  sway,
});

/** What a kind of tree is made of. */
export const treeMaterials = (
  engine: Engine,
  kind: number,
): { bark: MaterialId; leaves: MaterialId } => ({
  bark: engine.addMaterial({ ...BARK[kind]!, sway: SWAY[kind]! }),
  leaves: engine.addMaterial({
    ...leaf("twigs", LEAVES[kind]!, SWAY[kind]!),
    translucency: kind === PlantKind.pine ? 0.5 : 1.1,
  }),
});

/** One matrix per plant: turned about the vertical, scaled, standing at its foot. */
export function plantMatrix(
  out: Float32Array,
  i: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number,
): void {
  const [s, c] = [Math.sin(yaw) * scale, Math.cos(yaw) * scale];
  out.set([c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
}

/** Adds each level's mesh between the distances where it is drawn. */
function addLevels(
  engine: Engine,
  meshes: readonly (MeshData | null)[],
  ends: readonly number[],
  material: MaterialId,
  transforms: Transforms,
  instances: Uint32Array<ArrayBuffer>,
  castsShadow = true,
): { mesh: ReturnType<Engine["addMesh"]>; material: MaterialId } | undefined {
  let first;
  meshes.forEach((data, level) => {
    const far = ends[level];
    if (!data || far === undefined) return;
    const mesh = engine.addMesh(data);
    first ??= { mesh, material };
    engine.addBatch({
      mesh,
      material,
      transforms,
      instances,
      near: ends[level - 1] ?? 0,
      far,
      castsShadow,
    });
  });
  return first;
}

export function* buildPlants(engine: Engine, valley: Valley): Steps {
  const { plants, side, spacing, cover } = valley;
  const shapes = engine.context.quality.tier === "phone" ? FEWER : SHAPES;
  const count = plants.length / PLANT_STRIDE;
  const transforms = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  // By kind, shape, and whether rime holds it.
  const groups = new Map<string, number[]>();
  const from = (-(side - 1) * spacing) / 2;
  const at = (v: number): number =>
    Math.min(Math.max(Math.round((v - from) / spacing), 0), side - 1);
  for (let i = 0; i < count; i++) {
    const p = plants.subarray(i * PLANT_STRIDE, (i + 1) * PLANT_STRIDE);
    const [kind, x, y, z, yaw, scale] = [p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!];
    plantMatrix(matrices, i, x, y, z, yaw, scale);
    const rimed = kind === PlantKind.bare && cover[at(z) * side + at(x)] === Cover.frost;
    const key = `${kind},${Math.floor(yaw * 1000) % shapes},${Number(rimed)}`;
    const group = groups.get(key);
    if (group) group.push(i);
    else groups.set(key, [i]);
  }
  transforms.write(matrices);

  const made = BARK.map((_, kind) => treeMaterials(engine, kind));
  const rime = engine.addMaterial(RIME);
  const stone = engine.addMaterial({
    baseColor: [0.86, 0.86, 0.87],
    roughness: 1,
    layer: SURFACES["limestone"]!,
    tiling: 1 / GROUND.layers["limestone"]!,
  });
  const trees = new Map<string, Tree>();
  for (const [key, which] of groups) {
    yield;
    const [kind, shape, rimed] = key.split(",").map(Number) as [number, number, number];
    const instances = new Uint32Array(which);
    if (kind === PlantKind.boulder) {
      addLevels(engine, growBoulder(shape), BOULDER, stone, transforms, instances);
      continue;
    }
    const name = `${kind},${shape}`;
    const tree = trees.get(name) ?? growTree(kind as TreeKind, shape);
    trees.set(name, tree);
    const parts = [
      addLevels(
        engine,
        tree.levels.map((l) => l.wood),
        TREE,
        rimed ? rime : made[kind]!.bark,
        transforms,
        instances,
      ),
      addLevels(
        engine,
        tree.levels.map((l) => l.leaves),
        TREE,
        made[kind]!.leaves,
        transforms,
        instances,
      ),
    ].filter((p) => p !== undefined);
    engine.addImpostor({ parts, transforms, instances, near: TREE.at(-1)! });
  }
  yield;
  // Two of three on phones: each takes 200 bytes, and a small screen does not miss them.
  const low = undergrowth(valley);
  createUndergrowth(engine, shapes === SHAPES ? low : low.filter((_, i) => i % 3 > 0), stone);
}

function createUndergrowth(engine: Engine, spots: readonly Spot[], stone: MaterialId): void {
  const transforms = engine.createTransforms(spots.length);
  const matrices = new Float32Array(spots.length * 16);
  const groups = new Map<number, number[]>();
  spots.forEach(({ kind, x, y, z, yaw, scale }, i) => {
    plantMatrix(matrices, i, x, y, z, yaw, scale);
    const key = kind * SHAPES + (i % SHAPES);
    const group = groups.get(key);
    if (group) group.push(i);
    else groups.set(key, [i]);
  });
  transforms.write(matrices);
  const twigs = engine.addMaterial(leaf("brush", [0.9, 1, 0.9], 3));
  // Low plants: the bend grows with the square of the height, so a hand's breadth needs a large number.
  const fronds = engine.addMaterial(leaf("brush", [1, 1, 0.9], 8));
  const dry = engine.addMaterial({ ...leaf("brush", [0.8, 0.75, 0.7], 0), translucency: 0 });
  const stems = engine.addMaterial({ ...BARK[2]!, sway: 3 });
  const dead = engine.addMaterial(BARK[2]!);
  for (const [key, which] of groups) {
    const kind = Math.floor(key / SHAPES);
    const shape = key % SHAPES;
    const instances = new Uint32Array(which);
    if (kind === Under.stone) {
      addLevels(engine, growStone(shape), [8, 20, 60], stone, transforms, instances, false);
      continue;
    }
    const grown = [growFern, growBush, growFallenBranch][kind]!(shape);
    const ends = kind === Under.bush ? [14, 35, 110] : [9, 22, 50];
    const [wood, leaves] = [
      [stems, fronds],
      [stems, twigs],
      [dead, dry],
    ][kind] as [MaterialId, MaterialId];
    const casts = kind === Under.bush;
    addLevels(
      engine,
      grown.levels.map((l) => l.wood),
      ends,
      wood,
      transforms,
      instances,
      casts,
    );
    addLevels(
      engine,
      grown.levels.map((l) => l.leaves),
      ends,
      leaves,
      transforms,
      instances,
      casts,
    );
  }
}
