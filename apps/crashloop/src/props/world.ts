/** The placed props in the engine: their triangles, their drawings, and what is looked at. */
import type { Batch, Engine, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { roomOf, type V3 } from "../building/plan";
import { FINISHES, type Finish } from "./finish";
import { gazeAt } from "./gaze";
import type { Placed } from "./placed";
import { createSheets, type SheetOptions, type SheetSpec } from "./sheets";
import { panel } from "./shapes";

export interface PropsWorld {
  update(dt: number, eye: ArrayLike<number>, look: ArrayLike<number>): void;
  /** Items with a `from` show only if it is in the set; the others always. */
  show(from: ReadonlySet<string>): void;
  /** The prop looked at. */
  inspect(eye: ArrayLike<number>, look: ArrayLike<number>): Placed | null;
}

/** A copy of the mesh where the matrix puts it. */
export function moved({ vertices, indices }: MeshData, m: readonly number[]): MeshData {
  const out = vertices.slice();
  for (let i = 0; i < out.length; i += 8) {
    for (let p = 0; p < 6; p += 3) {
      const [x, y, z] = [vertices[i + p]!, vertices[i + p + 1]!, vertices[i + p + 2]!];
      // Points move and turn, normals only turn.
      const w = p === 0 ? 1 : 0;
      for (let k = 0; k < 3; k++)
        out[i + p + k] = m[k]! * x + m[4 + k]! * y + m[8 + k]! * z + m[12 + k]! * w;
    }
  }
  return { vertices: out, indices };
}

export function joined(meshes: readonly MeshData[]): MeshData {
  const vertices = new Float32Array(meshes.reduce((n, m) => n + m.vertices.length, 0));
  const indices = new Uint32Array(meshes.reduce((n, m) => n + m.indices.length, 0));
  let [v, i] = [0, 0];
  for (const mesh of meshes) {
    vertices.set(mesh.vertices, v);
    for (let k = 0; k < mesh.indices.length; k++) indices[i + k] = mesh.indices[k]! + v / 8;
    v += mesh.vertices.length;
    i += mesh.indices.length;
  }
  return { vertices, indices };
}

/** Where a sheet's mesh is, for the streaming to judge it by. */
function place({ vertices }: MeshData): Pick<SheetSpec, "middle" | "radius" | "normal"> {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  const sum = [0, 0, 0];
  for (let i = 0; i < vertices.length; i += 8) {
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k]!, vertices[i + k]!);
      high[k] = Math.max(high[k]!, vertices[i + k]!);
      sum[k]! += vertices[i + 3 + k]!;
    }
  }
  const length = Math.hypot(...sum);
  const curved = length < (vertices.length / 8) * 0.5;
  return {
    middle: low.map((v, k) => (v + high[k]!) / 2) as unknown as V3,
    radius: Math.hypot(...low.map((v, k) => high[k]! - v)) / 2,
    normal: curved ? [0, 0, 0] : (sum.map((v) => v / length) as unknown as V3),
  };
}

export function createPropsWorld(
  engine: Engine,
  placed: readonly Placed[],
  options: SheetOptions = {},
): PropsWorld {
  const transforms: Transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const instances = new Uint32Array([0]);
  const materials = new Map<Finish, MaterialId>();
  const materialOf = (finish: Finish): MaterialId => {
    let id = materials.get(finish);
    if (id === undefined) materials.set(finish, (id = engine.addMaterial(FINISHES[finish])));
    return id;
  };
  const add = (mesh: MeshData, material: MaterialId, room: number, shadow: boolean): Batch =>
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms,
      instances,
      castsShadow: shadow,
      ...(room < 0 ? {} : { room }),
    });

  /** What always stands there is merged by room and finish; what comes later has its own batches. */
  interface Group {
    room: number;
    finish: Finish;
    meshes: MeshData[];
    owner: Placed | null;
  }
  const groups = new Map<string, Group>();
  const specs: SheetSpec[] = [];
  const sheets: { mesh: MeshData; owner: Placed }[] = [];
  const batches = new Map<Placed, Batch[]>();

  for (const item of placed) {
    const room = roomOf(item.area);
    const owner = item.from === undefined ? null : item;
    for (const [finish, mesher] of item.model?.parts ?? []) {
      if (mesher.triangles === 0) continue;
      const key = `${room}:${finish}:${owner ? item.id : ""}`;
      let group = groups.get(key);
      if (!group) groups.set(key, (group = { room, finish, meshes: [], owner }));
      group.meshes.push(moved(mesher.build(40), item.matrix));
    }
    const own = [...(item.model?.sheets ?? [])];
    if (item.flat) {
      const { drawing } = item.flat;
      const mesh = item.flat.mesh ?? panel(drawing.width / 1000, drawing.height / 1000);
      own.push({ ...item.flat, mesh });
    }
    for (const { mesh, drawing, finish, glow } of own) {
      const world = moved(mesh, item.matrix);
      specs.push({
        drawing,
        seed: item.id,
        below: { ...FINISHES[finish], ...(glow && { emissive: [glow, glow, glow] }) },
        room,
        ...place(world),
      });
      sheets.push({ mesh: world, owner: item });
    }
  }

  const keep = (owner: Placed, batch: Batch): void => {
    const list = batches.get(owner);
    if (list) list.push(batch);
    else batches.set(owner, [batch]);
  };
  for (const { room, finish, meshes, owner } of groups.values()) {
    const material = FINISHES[finish];
    const batch = add(joined(meshes), materialOf(finish), room, !("emissive" in material));
    if (owner) keep(owner, batch);
  }
  const streamed = createSheets(engine, specs, options);
  sheets.forEach(({ mesh, owner }, i) => {
    const batch = add(mesh, streamed.materials[i]!, specs[i]!.room, false);
    if (owner.from !== undefined) keep(owner, batch);
  });

  const later = placed.filter((p) => p.from !== undefined);
  let shown: Placed[] = [];
  const show = (from: ReadonlySet<string>): void => {
    for (const item of later) {
      const visible = from.has(item.from!);
      for (const batch of batches.get(item) ?? []) batch.visible = visible;
    }
    sheets.forEach(({ owner }, i) => {
      if (owner.from !== undefined) streamed.show(i, from.has(owner.from));
    });
    shown = placed.filter((p) => p.from === undefined || from.has(p.from));
  };
  show(new Set());

  return {
    update: streamed.update,
    show,
    inspect: (eye, look) => gazeAt(shown, eye, look),
  };
}
