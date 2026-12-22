import type { MeshData } from "@vektor/engine";

/** Box with half extents, centred on the origin. UVs are in metres. */
export function box(hx: number, hy: number, hz: number): MeshData {
  const half = [hx, hy, hz];
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const hu = half[u] ?? 0;
    const hv = half[v] ?? 0;
    for (const sign of [1, -1]) {
      const base = vertices.length / 8;
      for (const [cu, cv] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const p = [0, 0, 0];
        const n = [0, 0, 0];
        p[axis] = sign * (half[axis] ?? 0);
        p[u] = cu * hu;
        p[v] = cv * hv;
        n[axis] = sign;
        vertices.push(...p, ...n, (cu + 1) * hu, (cv + 1) * hv);
      }
      const order = sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      indices.push(...order.map((i) => base + i));
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** Cylinder along X, centred on the origin. */
export function wheel(radius: number, halfWidth: number, segments = 24): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const x of [-halfWidth, halfWidth]) {
      vertices.push(x, c * radius, s * radius, 0, c, s, i / segments, x);
    }
    if (i < segments) {
      const b = i * 2;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  for (const side of [-1, 1]) {
    const centre = vertices.length / 8;
    vertices.push(side * halfWidth, 0, 0, side, 0, 0, 0.5, 0.5);
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      vertices.push(side * halfWidth, Math.cos(a) * radius, Math.sin(a) * radius, side, 0, 0, 0, 0);
      if (i === segments) continue;
      const [p, q] = side > 0 ? [i + 1, i + 2] : [i + 2, i + 1];
      indices.push(centre, centre + p, centre + q);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
