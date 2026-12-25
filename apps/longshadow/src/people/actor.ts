/** A figure in the scene: its bones, its parts as characters of the engine, and the things it carries. */
import type { Character, Engine, MaterialId, MeshId, SkinId } from "@vektor/engine";
import { SURFACES } from "../surfaces";
import { type Figure, mouldFigure, type Part } from "./figures";
import { foldParasol, mouldParasol, type PropName, type PropPart, PROPS } from "./props";
import { BONES, createRig, type Rig, toMatrices } from "@vektor/people";

/** One material per look, whoever wears it. */
export function createMaterials(engine: Engine) {
  const made = new Map<string, MaterialId>();
  return (
    p: Pick<Part, "layer" | "color"> & {
      metallic?: number;
      emissive?: Part["color"];
      opacity?: number;
    },
  ): MaterialId => {
    const key = JSON.stringify([p.layer, p.color, p.metallic, p.emissive, p.opacity]);
    let id = made.get(key);
    if (id === undefined) {
      id = engine.addMaterial({
        baseColor: p.color,
        roughness: p.layer ? 1 : p.opacity ? 0.08 : 0.5,
        metallic: p.metallic ?? 0,
        ...(p.layer && { layer: SURFACES[p.layer]! }),
        ...(p.emissive && { emissive: p.emissive }),
        ...(p.opacity && { opacity: p.opacity }),
      });
      made.set(key, id);
    }
    return id;
  };
}
export type Materials = ReturnType<typeof createMaterials>;

export interface Actor {
  rig: Rig;
  /** Sends the bones to the engine. */
  commit(): void;
}

export function createActor(
  engine: Engine,
  materials: Materials,
  figure: Figure,
  fine: number,
): Actor {
  const built = mouldFigure(figure, fine);
  const rig = createRig(built.rest);
  const body = createBody(engine, materials, built.parts);
  body.show(true, false, 1);
  return { rig, commit: () => toMatrices(rig, body.matrices) };
}

/** A body, plain or, with `rimes`, under frost. All parts follow the same bones. */
export interface Body {
  matrices: Float32Array;
  /** Bent every `rate`-th frame. */
  show(visible: boolean, rimed: boolean, rate: number): void;
  /** Its shapes leave the engine. */
  remove(): void;
}
const FROST: Part["color"] = [0.5, 0.56, 0.62];
export function createBody(
  engine: Engine,
  materials: Materials,
  parts: readonly Part[],
  rimes = false,
): Body {
  const all: { c: Character; rimed: boolean }[] = [];
  const skins: SkinId[] = [];
  for (const { mesh, joints, weights, ...look } of parts) {
    const skin = engine.addSkin({ mesh, joints, weights, bones: BONES });
    skins.push(skin);
    for (const rimed of rimes ? [false, true] : [false]) {
      const c = engine.addCharacter(skin, materials(rimed ? frosted(look) : look), all[0]?.c);
      c.visible = false;
      all.push({ c, rimed });
    }
  }
  return {
    matrices: all[0]!.c.matrices,
    show(visible, rimed, rate) {
      for (const one of all) {
        one.c.visible = visible && one.rimed === rimed;
        one.c.rate = rate;
      }
    },
    remove() {
      for (const skin of skins) engine.removeSkin(skin);
    },
  };
}
/** Faces stay readable under it, cloth carries crystals. */
function frosted(look: Pick<Part, "layer" | "color" | "metallic">): typeof look {
  const own = look.layer.startsWith("face") || look.layer === "eye" || look.layer === "skin";
  const w = own ? 0.5 : 0.62;
  const [r, g, b] = look.color.map((c, i) => c + (FROST[i]! - c) * w) as [number, number, number];
  return { layer: own ? look.layer : "rime", color: [r, g, b], metallic: 0 };
}

export interface Held {
  /** Column-major, from the prop to the world. */
  matrix: Float32Array<ArrayBuffer>;
  show(visible: boolean, rimed?: boolean): void;
  commit(): void;
}
/** Shapes are shared by all who carry the same thing. */
const shapes = new WeakMap<
  Engine,
  Map<PropName, { mesh: MeshId; look: Omit<PropPart, "mesh"> }[]>
>();
export function createProp(
  engine: Engine,
  materials: Materials,
  name: PropName,
  rimes = false,
): Held {
  const known =
    shapes.get(engine) ?? new Map<PropName, { mesh: MeshId; look: Omit<PropPart, "mesh"> }[]>();
  shapes.set(engine, known);
  const parts =
    known.get(name) ??
    PROPS[name]().parts.map(({ mesh, ...look }) => ({ mesh: engine.addMesh(mesh), look }));
  known.set(name, parts);
  const transforms = engine.createTransforms(1);
  const matrix = new Float32Array(16);
  const batches = (rimes ? [false, true] : [false]).flatMap((rimed) =>
    parts.map(({ mesh, look }) => ({
      rimed,
      batch: engine.addBatch({
        mesh,
        material: materials(
          rimed && look.layer ? { ...look, ...frosted({ metallic: 0, ...look }) } : look,
        ),
        transforms,
        instances: new Uint32Array([0]),
        castsShadow: look.opacity === undefined && !look.emissive,
      }),
    })),
  );
  return {
    matrix,
    show(visible, rimed = false) {
      for (const one of batches) one.batch.visible = visible && one.rimed === (rimes && rimed);
    },
    commit: () => transforms.write(matrix),
  };
}

/** The parasol that opens. */
export function createParasol(engine: Engine, materials: Materials) {
  const { bones, parts } = mouldParasol();
  const all: Character[] = [];
  for (const { mesh, joints, weights, ...look } of parts)
    all.push(
      engine.addCharacter(
        engine.addSkin({ mesh, joints, weights, bones }),
        materials(look),
        all[0],
      ),
    );
  const matrix = new Float32Array(16);
  return {
    matrix,
    update(open: number): void {
      for (const c of all) c.visible = open > 0.01;
      if (open > 0.01) foldParasol(open, all[0]!.matrices, matrix);
    },
  };
}

/** out = where a bone carries something: `at` in the rest pose, turned there by pitch, yaw, roll (`to`, see `local`). */
export function carry(out: Float32Array, rig: Rig, bone: number, to: Float32Array): void {
  const { rest, world, at } = rig;
  const [x, y, z, w] = [
    world[bone * 4]!,
    world[bone * 4 + 1]!,
    world[bone * 4 + 2]!,
    world[bone * 4 + 3]!,
  ];
  const m = [
    1 - 2 * (y * y + z * z),
    2 * (x * y + z * w),
    2 * (x * z - y * w),
    2 * (x * y - z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z + x * w),
    2 * (x * z + y * w),
    2 * (y * z - x * w),
    1 - 2 * (x * x + y * y),
  ] as const;
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 3; r++) {
      let v = 0;
      for (let k = 0; k < 3; k++) {
        const l = to[c * 4 + k]! - (c === 3 ? rest[bone * 3 + k]! : 0);
        v += m[k * 3 + r]! * l;
      }
      out[c * 4 + r] = v + (c === 3 ? at[bone * 3 + r]! : 0);
    }
  out[3] = out[7] = out[11] = 0;
  out[15] = 1;
}
/** A place in the rest pose: position, then the directions of the prop's +Y and -Z there. */
export function local(
  at: readonly [number, number, number],
  up: readonly [number, number, number],
  front: readonly [number, number, number],
): Float32Array<ArrayBuffer> {
  const l = Math.hypot(...up);
  const [ux, uy, uz] = up.map((v) => v / l) as [number, number, number];
  // x = up cross back
  let x = [
    uy * -front[2] + uz * front[1],
    uz * -front[0] + ux * front[2],
    ux * -front[1] + uy * front[0],
  ];
  const n = Math.hypot(...x);
  x = x.map((v) => v / n);
  const z = [x[1]! * uz - x[2]! * uy, x[2]! * ux - x[0]! * uz, x[0]! * uy - x[1]! * ux];
  return new Float32Array([...x, 0, ux, uy, uz, 0, ...z, 0, ...at, 1]) as Float32Array<ArrayBuffer>;
}
