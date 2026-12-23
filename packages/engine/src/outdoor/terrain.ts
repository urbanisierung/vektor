import {
  type Batch,
  type EngineContext,
  type MeshData,
  type Terrain,
  type Transforms,
  VERTEX_FLOATS,
} from "../api";
import { IDENTITY, type Scene } from "./scene";

/** Cells per side of a tile, and samples per cell of the mesh. */
const TILE = 64;
const STRIDE = 2;

/** The cells of one tile that are covered with `layer`, null for none. */
export function tileMesh(t: Terrain, ti: number, tj: number, layer: number): MeshData | null {
  const n = TILE / STRIDE + 1;
  const at = (i: number, j: number): number => {
    const last = t.side - 1;
    return Math.min(Math.max(j, 0), last) * t.side + Math.min(Math.max(i, 0), last);
  };
  const indices: number[] = [];
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      if (t.cover[at(ti * TILE + i * STRIDE + 1, tj * TILE + j * STRIDE + 1)] !== layer) continue;
      const a = j * n + i;
      indices.push(a, a + n + 1, a + 1, a, a + n, a + n + 1);
    }
  }
  if (indices.length === 0) return null;
  const vertices = new Float32Array(n * n * VERTEX_FLOATS);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [x, z] = [ti * TILE + i * STRIDE, tj * TILE + j * STRIDE];
      const dx = t.heights[at(x + 1, z)]! - t.heights[at(x - 1, z)]!;
      const dz = t.heights[at(x, z + 1)]! - t.heights[at(x, z - 1)]!;
      const length = Math.hypot(dx, 2 * t.spacing, dz);
      vertices.set(
        [
          t.min[0] + x * t.spacing,
          t.heights[at(x, z)]!,
          t.min[1] + z * t.spacing,
          -dx / length,
          (2 * t.spacing) / length,
          -dz / length,
          x * t.spacing,
          z * t.spacing,
        ],
        (j * n + i) * VERTEX_FLOATS,
      );
    }
  }
  return { vertices, indices: new Uint32Array(indices) };
}

export function createTerrain(_ctx: EngineContext, scene: Scene) {
  let place: Transforms | undefined;
  let tiles: Batch[] = [];
  return {
    set(terrain: Terrain | null): void {
      for (const tile of tiles) tile.visible = false;
      tiles = [];
      if (!terrain) return;
      if (!place) {
        place = scene.createTransforms(1);
        place.write(IDENTITY);
      }
      const count = (terrain.side - 1) / TILE;
      for (let tj = 0; tj < count; tj++) {
        for (let ti = 0; ti < count; ti++) {
          terrain.layers.forEach((material, layer) => {
            const mesh = tileMesh(terrain, ti, tj, layer);
            if (!mesh) return;
            const desc = {
              mesh: scene.addMesh(mesh),
              material,
              transforms: place!,
              instances: new Uint32Array([0]),
            };
            tiles.push(scene.addBatch(desc));
          });
        }
      }
    },
  };
}
