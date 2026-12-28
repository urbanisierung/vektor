/** Woods, hedges and single trees: real meshes near the road, six trees to a picture further out. */
import { type BatchDesc, type Engine, isLean, type MaterialId, type Rgb } from "@vektor/engine";
import { growBush, growConifer, growGroup, growTree, type Level } from "@vektor/plants";
import { breathe } from "@vektor/shell";
import { growGrove, growOilPalm, growPalm } from "./palm";
import type { Look } from "../circuits/circuit";
import { SURFACES } from "../surfaces";
import { type Country, TREES, type TreeName, type Trees } from "./read";

interface Kind {
  /** Levels of each shape, nearest first. */
  shapes: () => (readonly Level[])[];
  /** Metres where each level ends; then come pictures, if there are any. */
  ends: readonly number[];
  picture: boolean;
  /** Times the size in the file. */
  size: number;
  leaves: "needles" | "larch" | "leaves" | "bush" | "palm" | "oil";
  /** Stands as the file says, not turned: planted in rows. */
  rows?: boolean;
}
const CONIFER = [32, 90, 210];

const inGroup = (name: "spruces" | "mixed" | "beeches") => (): (readonly Level[])[] => [
  [growGroup(name)],
];

const KINDS = (lean: boolean, gums = false): Record<TreeName, Kind> => {
  const shapes = (n: number, few: number, make: (i: number) => readonly Level[]) => () =>
    Array.from({ length: lean ? few : n }, (_, i) => make(i));
  /** A phone starts with the second level: its screen shows no more. */
  const from = (levels: readonly Level[]) => (lean ? levels.slice(1) : levels);
  const ends = (all: readonly number[]) => (lean ? [55, 150] : all);
  return {
    spruce: {
      shapes: shapes(3, 1, (i) => from(growConifer("spruce", i).levels)),
      ends: ends(CONIFER),
      picture: true,
      size: 1,
      leaves: "needles",
    },
    larch: gums
      ? {
          // Eucalypts: tall and open.
          shapes: shapes(2, 1, (i) => growTree(0, i + 4).levels.slice(1)),
          ends: ends([40, 190]),
          picture: true,
          size: 1.5,
          leaves: "larch",
        }
      : {
          shapes: shapes(2, 1, (i) => from(growConifer("larch", i).levels)),
          ends: ends(CONIFER),
          picture: true,
          size: 1,
          leaves: "larch",
        },
    beech: {
      // The finest level of these has 8,000 triangles: nobody walks up to one.
      shapes: shapes(2, 1, (i) => growTree(0, i).levels.slice(1)),
      ends: ends([40, 190]),
      picture: true,
      size: 1.35,
      leaves: "leaves",
    },
    small: {
      shapes: shapes(2, 1, (i) => growTree(3, i).levels.slice(1)),
      ends: ends([32, 150]),
      picture: true,
      size: 1.5,
      leaves: "leaves",
    },
    bush: {
      shapes: shapes(2, 1, (i) => from(growBush(i).levels)),
      ends: lean ? [30, 260] : [16, 60, 420],
      picture: false,
      size: 2.1,
      leaves: "bush",
    },
    spruces: { shapes: inGroup("spruces"), ends: [1], picture: true, size: 1, leaves: "needles" },
    mixed: { shapes: inGroup("mixed"), ends: [1], picture: true, size: 1, leaves: "needles" },
    beeches: { shapes: inGroup("beeches"), ends: [1], picture: true, size: 1, leaves: "leaves" },
    palm: {
      shapes: shapes(2, 1, (i) => from(growPalm(i))),
      ends: lean ? [70, 700] : [45, 160, 1400],
      picture: false,
      size: 1,
      leaves: "palm",
    },
    oil: {
      shapes: shapes(2, 1, (i) => from(growOilPalm(i))),
      // Not further: every mesh within its distance takes a place in the engine's list, also behind the camera, and that is full at 65,536.
      ends: ends([40, 130, 260]),
      picture: true,
      size: 1,
      leaves: "oil",
    },
    grove: {
      shapes: () => [[growGrove()]],
      ends: [1],
      picture: true,
      size: 1,
      leaves: "oil",
      rows: true,
    },
  };
};

export type LeafTints = Partial<Record<Kind["leaves"], Rgb>>;

/** `trees`: times the usual colours. `leaves`: colours of the beeches' leaves by shape. */
type Tints = Pick<Look, "trees" | "leaves" | "crowns" | "gums">;

const LEAF = [0.66, 0.74, 0.74] as const;
const PALM = [0.07, 0.12, 0.025] as const;
const OIL = [0.034, 0.066, 0.014] as const;
function materials(engine: Engine, { trees: tints = {}, leaves: byShape = [], gums }: Tints) {
  const bark = (r: number, g: number, b: number): MaterialId =>
    engine.addMaterial({
      baseColor: [r, g, b],
      layer: SURFACES["pinebark"]!,
      roughness: 1,
      sway: 0.08,
    });
  const leaf = (
    name: Kind["leaves"],
    layer: string,
    baseColor: readonly [number, number, number],
    translucency: number,
    sway: number,
  ): MaterialId =>
    engine.addMaterial({
      baseColor: baseColor.map((v, c) => v * (tints[name]?.[c] ?? 1)) as [number, number, number],
      layer: SURFACES[layer]!,
      roughness: 1,
      cutout: 0.5,
      translucency,
      sway,
    });
  /** Of no texture; cut out only so that both sides are seen. */
  const plain = (
    name: "palm" | "oil",
    base: readonly [number, number, number],
    sway: number,
  ): MaterialId =>
    engine.addMaterial({
      baseColor: base.map((v, c) => v * (tints[name]?.[c] ?? 1)) as [number, number, number],
      roughness: 0.6,
      cutout: 0.5,
      translucency: 0.5,
      sway,
    });
  const beech = { wood: bark(0.85, 0.95, 1.05), leaves: leaf("leaves", "twigs", LEAF, 0.7, 0.16) };
  return {
    /** Of a beech, by its shape. */
    beeches: byShape.map((tint) => ({
      ...beech,
      leaves: leaf("leaves", "twigs", tint, 0.7, 0.16),
    })),
    needles: {
      wood: bark(0.9, 0.85, 0.8),
      leaves: leaf("needles", "twigs", [1.4, 1.55, 1.35], 0.55, 0.08),
    },
    larch: gums
      ? {
          wood: bark(2.6, 2.7, 2.75),
          leaves: leaf("larch", "twigs", gums, 0.6, 0.2),
        }
      : {
          wood: bark(1, 0.95, 0.9),
          leaves: leaf("larch", "twigs", [1.45, 1.6, 1.05], 0.8, 0.12),
        },
    leaves: beech,
    bush: { wood: bark(0.75, 0.72, 0.7), leaves: leaf("bush", "brush", [0.8, 0.95, 0.9], 0.6, 2) },
    palm: { wood: bark(1.5, 1.35, 1.2), leaves: plain("palm", PALM, 0.2) },
    oil: { wood: bark(0.62, 0.5, 0.4), leaves: plain("oil", OIL, 0.1) },
  };
}

/** Six trees in one, of which there is nothing but a picture. */
const isGroup = (k: number): boolean =>
  (k >= TREES.indexOf("spruces") && k <= TREES.indexOf("beeches")) || k === GROVE;
const GROVE = TREES.indexOf("grove");

/** Which of `trees` stand, by kind and shape. */
export function groupTrees(
  { count, kind, x, z }: Trees,
  shapes: readonly number[],
  stands: (i: number) => boolean,
): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    if (!stands(i)) continue;
    const k = kind[i]!;
    const key = k * 16 + (Math.abs(Math.round(x[i]! * 8) * 7 + Math.round(z[i]! * 8)) % shapes[k]!);
    const group = out.get(key);
    if (group) group.push(i);
    else out.set(key, [i]);
  }
  return out;
}

export async function createTrees(
  engine: Engine,
  { trees, outer }: Pick<Country, "trees" | "outer">,
  heightAt: (x: number, z: number) => number,
  /** For stills: every tree at this level of detail, one past the last for its picture. */
  only: number | null,
  /** Whether something that reaches so far may stand at x, z. */
  free: (x: number, z: number, reach: number) => boolean,
  tints: Tints = {},
): Promise<void> {
  const lean = isLean(engine.context.quality.tier);
  const kinds = KINDS(lean, !!tints.gums);
  const made = materials(engine, tints);
  const grown: ReturnType<(typeof kinds)[(typeof TREES)[number]]["shapes"]>[] = [];
  for (const name of TREES) {
    await breathe();
    grown.push(kinds[name].shapes());
  }
  await breathe();
  /** On a phone two of five groups are left out, and their neighbours are larger; of single trees every fourth. */
  const sparse = (k: number, i: number): boolean =>
    lean && k !== GROVE && (isGroup(k) ? i % 5 < 2 : i % 4 === 0);

  const all: Country["outer"] = {
    count: trees.count + outer.count,
    kind: joined(Uint8Array, trees.kind, outer.kind),
    size: joined(Float32Array, trees.size, outer.size),
    x: joined(Float32Array, trees.x, outer.x),
    z: joined(Float32Array, trees.z, outer.z),
    y: joined(Float32Array, new Float32Array(trees.count), outer.y),
  };
  const groups = groupTrees(
    all,
    grown.map((g) => g.length),
    (i) => {
      const k = all.kind[i]!;
      if (sparse(k, i)) return false;
      return i >= trees.count || free(all.x[i]!, all.z[i]!, isGroup(k) ? 9 : 2.5);
    },
  );
  const standing = [...groups.values()].reduce((n, g) => n + g.length, 0);
  const transforms = engine.createTransforms(standing);
  const matrices = new Float32Array(standing * 16);
  let next = 0;
  for (const [key, which] of groups) {
    await breathe();
    const k = key >> 4;
    const { ends: usual, picture, size, leaves, rows } = kinds[TREES[k]!];
    const ends =
      only === null ? usual : usual.map((_, l) => (l < only ? 0.01 * (l + 1) : 5000 + l));
    const instances = new Uint32Array(which.length);
    which.forEach((i, n) => {
      const [x, z] = [all.x[i]!, all.z[i]!];
      const y = i < trees.count ? heightAt(x, z) - 0.15 : all.y[i]!;
      const s = all.size[i]! * size * (lean && isGroup(k) && !rows ? 1.22 : 1);
      // By where it stands, so that it stays when the file changes elsewhere.
      const yaw = rows ? 0 : (((x * 12.9898 + z * 78.233) % 1) + 1) * Math.PI * 2;
      // Crowns like umbrellas: broader by as much as they are lower.
      const broad =
        leaves === "leaves" ? (tints.crowns ?? 1) : tints.gums && leaves === "larch" ? 0.78 : 1;
      const [sin, cos] = [Math.sin(yaw) * s * broad, Math.cos(yaw) * s * broad];
      matrices.set(
        [cos, 0, -sin, 0, 0, s / broad ** 0.6, 0, 0, sin, 0, cos, 0, x, y, z, 1],
        next * 16,
      );
      instances[n] = next++;
    });
    const parts: { mesh: BatchDesc["mesh"]; material: MaterialId }[] = [];
    for (const [l, level] of grown[k]![key & 15]!.entries()) {
      const far = ends[l];
      if (far === undefined) break;
      for (const part of ["wood", "leaves"] as const) {
        const data = level[part];
        if (!data) continue;
        const mesh = engine.addMesh(data);
        const own =
          leaves === "leaves" ? made.beeches[(key & 15) % made.beeches.length] : undefined;
        const material = (own ?? made[leaves])[part];
        if (l === 0) parts.push({ mesh, material });
        // Of a group there is nothing but its picture.
        if (!isGroup(k))
          engine.addBatch({ mesh, material, transforms, instances, near: ends[l - 1] ?? 0, far });
      }
    }
    if (picture)
      engine.addImpostor({ parts, transforms, instances, near: !isGroup(k) ? ends.at(-1)! : 1 });
  }
  transforms.write(matrices);
}

function joined<T extends Uint8Array | Float32Array>(
  Kind: new (length: number) => T,
  a: ArrayLike<number>,
  b: ArrayLike<number>,
): T {
  const out = new Kind(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}
