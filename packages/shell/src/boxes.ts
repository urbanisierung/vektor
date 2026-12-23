import type { MeshData } from "@vektor/engine";
import { SOLID_STRIDE, Solid } from "./sim";

/** Normal, then the two directions along the face, so that u x v = normal. */
const FACES = [
  [0, 1, 2],
  [1, 2, 0],
  [2, 0, 1],
] as const;

/**
 * One mesh in world space of the solids that `want` picks, for transforms that stay the identity:
 * triplanar textures then run on from box to box. UVs are metres along each face. Null for none.
 */
export function solidsMesh(
  solids: Float32Array,
  want: (kind: number, room: number, index: number) => boolean,
): MeshData | null {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i * SOLID_STRIDE < solids.length; i++) {
    const s = solids.subarray(i * SOLID_STRIDE, (i + 1) * SOLID_STRIDE);
    if (!want(s[Solid.kind]!, s[Solid.room]!, i)) continue;
    const half = s.subarray(Solid.half, Solid.half + 3);
    const [qx, qy, qz, qw] = s.subarray(Solid.rot, Solid.rot + 4) as unknown as number[];
    const turn = (v: readonly number[]): [number, number, number] => {
      const [x, y, z] = v as [number, number, number];
      const tx = 2 * (qy! * z - qz! * y);
      const ty = 2 * (qz! * x - qx! * z);
      const tz = 2 * (qx! * y - qy! * x);
      return [
        x + qw! * tx + qy! * tz - qz! * ty,
        y + qw! * ty + qz! * tx - qx! * tz,
        z + qw! * tz + qx! * ty - qy! * tx,
      ];
    };
    for (const [n, u, v] of FACES) {
      for (const side of [1, -1]) {
        const first = vertices.length / 8;
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const) {
          const p = [0, 0, 0];
          p[n] = side * half[n]!;
          p[u] = a * side * half[u]!;
          p[v] = b * half[v]!;
          const at = turn(p);
          const normal = [0, 0, 0];
          normal[n] = side;
          for (let k = 0; k < 3; k++) vertices.push(at[k]! + s[Solid.center + k]!);
          vertices.push(...turn(normal), (a + 1) * half[u]!, (b + 1) * half[v]!);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
  }
  if (indices.length === 0) return null;
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
