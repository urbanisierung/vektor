import type { MeshData } from "./api";

/** Null for a sound mesh, otherwise what is wrong with it. Slow: for tests and while building a mesh. */
export function meshProblem({ vertices, indices }: MeshData): string | null {
  if (indices.length === 0) return "empty";
  if (!vertices.every(Number.isFinite)) return "not finite";
  const used = new Set(indices);
  if (used.size !== vertices.length / 8) return "unreferenced vertices";
  const at = (i: number, o: number): number => vertices[(indices[i] ?? 0) * 8 + o] ?? 0;
  for (let t = 0; t < indices.length; t += 3) {
    const e = (i: number, o: number): number => at(t + i, o) - at(t, o);
    const n = [
      e(1, 1) * e(2, 2) - e(1, 2) * e(2, 1),
      e(1, 2) * e(2, 0) - e(1, 0) * e(2, 2),
      e(1, 0) * e(2, 1) - e(1, 1) * e(2, 0),
    ];
    for (let i = 0; i < 3; i++) {
      if (n.reduce((sum, v, o) => sum + v * at(t + i, 3 + o), 0) <= 0) {
        return `triangle ${t / 3} faces inward`;
      }
    }
  }
  return null;
}
