/**
 * The finished rooms as triangles, for the layout to put things on. Builds the real building with an
 * engine that only listens. Slow and large: for `layout.ts`, never for the page.
 */
import {
  type Batch,
  type BatchDesc,
  createLights,
  type Engine,
  type Material,
  type MeshData,
} from "@vektor/engine";
import { Kit, RoomKit } from "../building/kit";
import { hangLamps } from "../building/lamps";
import { DESIGNS } from "../building/places";
import { type Area, AREAS, roomOf } from "../building/plan";
import { buildShell } from "../building/shell";
import { boxes, buildingBoxes } from "../building/solids";
import { Soup } from "./soup";

interface Piece {
  /** Nine floats per triangle, in the world. */
  corners: Float32Array;
  clear: boolean;
}

/** All that `build` hands to the engine, where it is when nobody has moved it yet. */
function listen(build: (kit: Kit) => void): Piece[] {
  const materials: Material[] = [];
  const meshes: MeshData[] = [];
  const batches: BatchDesc[] = [];
  const written = new Map<unknown, Float32Array>();
  const engine = {
    context: { quality: { tier: "high" } },
    lights: createLights(),
    addMaterial: (m: Material) => materials.push(m) - 1,
    addMesh: (m: MeshData) => meshes.push(m) - 1,
    createTransforms: () => {
      const transforms = { write: (d: Float32Array) => void written.set(transforms, d.slice()) };
      return transforms;
    },
    addBatch(desc: BatchDesc): Batch {
      batches.push(desc);
      return { visible: true };
    },
  } as unknown as Engine;
  const kit = new Kit(engine);
  build(kit);
  kit.flush();
  return batches.flatMap(({ mesh, material, transforms, instances }) => {
    const { vertices, indices } = meshes[mesh]!;
    const matrices = written.get(transforms)!;
    return [...instances].map((i): Piece => {
      const m = matrices.subarray(i * 16, i * 16 + 16);
      const corners = new Float32Array(indices.length * 3);
      for (let n = 0; n < indices.length; n++) {
        const v = indices[n]! * 8;
        for (let k = 0; k < 3; k++)
          corners[n * 3 + k] =
            m[k]! * vertices[v]! +
            m[4 + k]! * vertices[v + 1]! +
            m[8 + k]! * vertices[v + 2]! +
            m[12 + k]!;
      }
      return { corners, clear: (materials[material]!.opacity ?? 1) < 0.6 };
    });
  });
}

let shell: Piece[] | undefined;
const made = new Map<string, Soup>();

/** Walls, trim, lamps and furniture of an area, and what its neighbours show there. */
export function sceneryOf(area: Area): Soup {
  const known = made.get(area.id);
  if (known) return known;
  shell ??= listen((kit) => buildShell(kit, boxes(buildingBoxes())));
  const own = listen((kit) => {
    const room = new RoomKit(kit, roomOf(area.id), area.min, area.max);
    hangLamps(room, AREAS[room.room]!);
    for (const part of DESIGNS[area.id]?.build(room) ?? []) part.update(0, 0);
  });
  const corners: number[] = [];
  const clear: number[] = [];
  for (const piece of [...shell, ...own])
    for (let i = 0; i < piece.corners.length; i += 9) {
      const t = piece.corners.subarray(i, i + 9);
      const near = [0, 1, 2].every(
        (k) =>
          Math.min(t[k]!, t[k + 3]!, t[k + 6]!) < area.max[k]! + 0.3 &&
          Math.max(t[k]!, t[k + 3]!, t[k + 6]!) > area.min[k]! - 0.3,
      );
      if (!near) continue;
      for (const v of t) corners.push(v);
      clear.push(Number(piece.clear));
    }
  const soup = new Soup(Float32Array.from(corners), Uint8Array.from(clear));
  made.set(area.id, soup);
  return soup;
}
