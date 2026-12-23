/** The placed props as plain data: a worker makes it, the page only hands it to the engine. */
import type { Material, MeshData } from "@vektor/engine";
import { roomOf, type V3 } from "../building/plan";
import { FINISHES, type Finish } from "./finish";
import type { Placed } from "./placed";
import { panel } from "./shapes";
import type { Drawing } from "./types";

/** What there is to know of a prop without its body. */
export type Item = Pick<Placed, "id" | "prop" | "from" | "min" | "max">;
/** A drawing without its painter. */
export type Paper = Pick<Drawing, "width" | "height" | "density" | "live">;

export interface Solid {
  mesh: MeshData;
  finish: Finish;
  room: number;
  /** When it is there; none: always. */
  from?: string;
}
export interface SheetSpec {
  mesh: MeshData;
  paper: Paper;
  /** What lies below the picture. */
  below: Material;
  /** In the world: middle and radius of its mesh. */
  middle: V3;
  radius: number;
  /** Its mean normal; zero for one that wraps around and shows from all sides. */
  normal: V3;
  room: number;
  from?: string;
}
export interface Plan {
  items: Item[];
  solids: Solid[];
  sheets: SheetSpec[];
}
/** What paints the sheet of the same index in the plan. */
export interface Brush {
  drawing: Drawing;
  seed: string;
}

/** Vertices of one merged mesh: handing over a larger one would take too much of a frame. */
const MOST = 20_000;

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

export function planProps(placed: readonly Placed[]): { plan: Plan; brushes: Brush[] } {
  /** What always stands there is merged by room and finish; what comes later stays by itself. */
  interface Group {
    solid: Omit<Solid, "mesh">;
    meshes: MeshData[];
    vertices: number;
  }
  const open = new Map<string, Group>();
  const groups: Group[] = [];
  const sheets: SheetSpec[] = [];
  const brushes: Brush[] = [];

  for (const item of placed) {
    const room = roomOf(item.area);
    const from = item.from === undefined ? {} : { from: item.from };
    for (const [finish, mesher] of item.model?.parts ?? []) {
      if (mesher.triangles === 0) continue;
      const key = `${room}:${finish}:${item.from === undefined ? "" : item.id}`;
      const mesh = moved(mesher.build(40), item.matrix);
      const count = mesh.vertices.length / 8;
      let group = open.get(key);
      if (!group || group.vertices + count > MOST) {
        group = { solid: { room, finish, ...from }, meshes: [], vertices: 0 };
        open.set(key, group);
        groups.push(group);
      }
      group.meshes.push(mesh);
      group.vertices += count;
    }
    const own = [...(item.model?.sheets ?? [])];
    if (item.flat) {
      const { drawing } = item.flat;
      const mesh = item.flat.mesh ?? panel(drawing.width / 1000, drawing.height / 1000);
      own.push({ ...item.flat, mesh });
    }
    for (const { mesh, drawing, finish, glow } of own) {
      const world = moved(mesh, item.matrix);
      const { width, height, density, live } = drawing;
      sheets.push({
        mesh: world,
        paper: { width, height, ...(density && { density }), ...(live && { live }) },
        below: { ...FINISHES[finish], ...(glow && { emissive: [glow, glow, glow] }) },
        room,
        ...from,
        ...place(world),
      });
      brushes.push({ drawing, seed: item.id });
    }
  }
  return {
    plan: {
      items: placed.map(({ id, prop, from, min, max }) => ({
        id,
        ...(prop && { prop }),
        ...(from !== undefined && { from }),
        min,
        max,
      })),
      solids: groups.map(({ meshes, solid }) => ({ ...solid, mesh: joined(meshes) })),
      sheets,
    },
    brushes,
  };
}
