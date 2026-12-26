import type { MeshData } from "@vektor/engine";

/** The engine shows pictures on meshes of at most this many triangles. */
const MOST = 4096;

/** Pieces small enough for a picture. Normals stay as they are, so no seam is seen. */
export function split(mesh: MeshData, most = MOST): MeshData[] {
  if (mesh.indices.length <= most * 3) return mesh.indices.length ? [mesh] : [];
  const out: MeshData[] = [];
  for (let from = 0; from < mesh.indices.length; from += most * 3) {
    const some = mesh.indices.subarray(from, from + most * 3);
    const ids = new Map<number, number>();
    const vertices: number[] = [];
    const indices = Uint32Array.from(some, (v) => {
      let id = ids.get(v);
      if (id === undefined) {
        ids.set(v, (id = ids.size));
        vertices.push(...mesh.vertices.subarray(v * 8, v * 8 + 8));
      }
      return id;
    });
    out.push({ vertices: new Float32Array(vertices), indices });
  }
  return out;
}
