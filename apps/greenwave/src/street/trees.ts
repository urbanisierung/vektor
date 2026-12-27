/** Trees along the course, where the map has them: real leaves near by, pictures further out. A city that plants some lists `PLANTS` in its `surfaces`. */
import { type BatchDesc, isLean, type MaterialId, type Rgb } from "@vektor/engine";
import { layersWith } from "@vektor/hudson/surfaces";
import { growTree, PLANTS, type Tree, type TreeKind } from "@vektor/plants";
import type { Stage } from "../part";

/** What `tool/plant.ts` writes: x and z in quarters of a metre, y in tenths, as base64. */
export interface Planted {
  count: number;
  places: string;
}
export interface TreeLook {
  kind: TreeKind;
  /** A shape of its own instead of `kind`: as `growTree`, the first of its levels is not used. */
  grow?: (shape: number) => Tree;
  /** Times the size it is grown in. */
  size: number;
  /** As `Material.baseColor` over the pictures of leaves and bark. */
  leaves: Rgb;
  bark: Rgb;
  /** How bright the leaves are at night. */
  glow: Rgb;
}

/** Metres where the finer meshes end; then come pictures. */
const ENDS = [45, 130];
const LEAN = [22, 90];

export function createTrees({ engine }: Stage, { count, places }: Planted, look: TreeLook): void {
  const lean = isLean(engine.context.quality.tier);
  const bytes = Uint8Array.from(atob(places), (c) => c.charCodeAt(0));
  const at = new Int16Array(bytes.buffer);
  const layers = layersWith([PLANTS]);
  const wood = engine.addMaterial({
    baseColor: [...look.bark],
    layer: layers["beechbark"]!,
    roughness: 1,
  });
  const leaves = engine.addMaterial({
    baseColor: [...look.leaves],
    layer: layers["twigs"]!,
    roughness: 1,
    cutout: 0.5,
    translucency: 0.7,
    // By night the crowns catch the glow of the whole street, not only of the lamps near the car.
    emissive: [...look.glow],
    lit: true,
    atNight: true,
    sway: 0.16,
  });
  const shapes = lean ? 1 : 2;
  const transforms = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  const groups: number[][] = Array.from({ length: shapes }, () => []);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [at[i * 3]! / 4, at[i * 3 + 1]! / 10, at[i * 3 + 2]! / 4];
    // By where it stands, so that every load gives the same trees.
    const chance = (((x * 12.9898 + z * 78.233) % 1) + 1) % 1;
    const s = look.size * (0.86 + 0.28 * chance);
    const [sin, cos] = [Math.sin(chance * 40) * s, Math.cos(chance * 40) * s];
    matrices.set([cos, 0, -sin, 0, 0, s, 0, 0, sin, 0, cos, 0, x, y - 0.1, z, 1], i * 16);
    groups[Math.floor(chance * 97) % shapes]!.push(i);
  }
  transforms.write(matrices);
  const ends = lean ? LEAN : ENDS;
  groups.forEach((which, shape) => {
    const instances = Uint32Array.from(which);
    const parts: { mesh: BatchDesc["mesh"]; material: MaterialId }[] = [];
    // The finest level has 8,000 triangles: nobody walks up to one.
    (look.grow?.(shape) ?? growTree(look.kind, shape)).levels.slice(1).forEach((level, l) => {
      const far = ends[l];
      if (far === undefined) return;
      for (const [data, material] of [
        [level.wood, wood],
        [level.leaves, leaves],
      ] as const) {
        if (!data) continue;
        const mesh = engine.addMesh(data);
        if (l === 0) parts.push({ mesh, material });
        engine.addBatch({
          mesh,
          material,
          transforms,
          instances,
          near: ends[l - 1] ?? 0,
          far,
          castsShadow: false,
        });
      }
    });
    engine.addImpostor({ parts, transforms, instances, near: ends[1]!, castsShadow: false });
  });
}
