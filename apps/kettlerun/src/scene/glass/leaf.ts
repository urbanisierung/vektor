/** Leaves with a texture of their own: each has its rib, its veins and its rim where a leaf has them. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { add, cross, scale, sub, unit, type V3 } from "@vektor/shell";
import { Model } from "../../look/kit";

class Skin {
  readonly vertices: number[] = [];
  readonly indices: number[] = [];
}

/** A model that also takes sheets with UVs: u across, v from the tip. Their materials are cut out, so both sides show. */
export class Grown extends Model {
  private readonly skins = new Map<MaterialId, Skin>();

  sheet(
    material: MaterialId,
    rows: readonly (readonly V3[])[],
    uv: (i: number, j: number) => readonly [number, number],
    /** Which side is the upper one: normals look there. */
    up: V3,
  ): void {
    let skin = this.skins.get(material);
    if (!skin) this.skins.set(material, (skin = new Skin()));
    const first = skin.vertices.length / 8;
    const [nj, ni] = [rows.length, rows[0]!.length];
    const mid = this.normal(rows, ni >> 1, nj >> 1);
    const turn = mid[0] * up[0] + mid[1] * up[1] + mid[2] * up[2] < 0;
    for (let j = 0; j < nj; j++)
      for (let i = 0; i < ni; i++) {
        const n = this.normal(rows, i, j);
        const [u, v] = uv(i, j);
        const s = turn ? -1 : 1;
        skin.vertices.push(...rows[j]![i]!, n[0] * s, n[1] * s, n[2] * s, u * 0.998 + 0.001, v);
      }
    for (let j = 1; j < nj; j++)
      for (let i = 1; i < ni; i++) {
        const [a, b, c, d] = [
          first + (j - 1) * ni + i - 1,
          first + (j - 1) * ni + i,
          first + j * ni + i,
          first + j * ni + i - 1,
        ];
        if (turn) skin.indices.push(a, c, b, a, d, c);
        else skin.indices.push(a, b, c, a, c, d);
      }
  }
  private normal(rows: readonly (readonly V3[])[], i: number, j: number): V3 {
    const [nj, ni] = [rows.length - 1, rows[0]!.length - 1];
    const u = sub(rows[j]![Math.min(ni, i + 1)]!, rows[j]![Math.max(0, i - 1)]!);
    const v = sub(rows[Math.min(nj, j + 1)]![i]!, rows[Math.max(0, j - 1)]![i]!);
    const n = cross(u, v);
    return Math.hypot(...n) < 1e-9 ? [0, 1, 0] : unit(n);
  }
  override meshes(crease = 40): [MaterialId, MeshData][] {
    const out = super.meshes(crease);
    for (const [material, { vertices, indices }] of this.skins)
      out.push([
        material,
        { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) },
      ]);
    return out;
  }
}

/** Half widths of a leaf along its length, 0..1. */
export type Outline = (t: number) => number;
/** Broad below the middle, a tip that is drawn out. */
export const oval: Outline = (t) => Math.sin(Math.PI * Math.min(1, t ** 0.72)) ** 0.75;
/** Even for most of its length: straps, bananas. */
export const strap: Outline = (t) =>
  Math.min(1, (t / 0.16) ** 0.6) * Math.max(0, 1 - ((t - 0.55) / 0.45) ** 3 * (t > 0.55 ? 1 : 0));
export const feather: Outline = (t) =>
  Math.min(1, 0.45 + t * 3) * Math.min(1, ((1 - t) / 0.45) ** 0.7);

/** A ribbon along a path. `up`: where its upper side looks. */
export function ribbon(
  model: Grown,
  material: MaterialId,
  path: readonly V3[],
  up: V3,
  half: number,
  outline: Outline,
  { cup = 0.25, across = 4, wave = 0 }: { cup?: number; across?: number; wave?: number } = {},
): void {
  const last = path.length - 1;
  const rows = path.map((p, j): V3[] => {
    const t = j / last;
    const way = unit(sub(path[Math.min(last, j + 1)]!, path[Math.max(0, j - 1)]!));
    const side = unit(cross(up, way));
    const n = cross(way, side);
    const w = Math.max(0.004, half * outline(t));
    return Array.from({ length: across + 1 }, (_, i): V3 => {
      const u = (i / across) * 2 - 1;
      const lift = cup * w * u * u + wave * w * Math.sin(t * 21 + (u > 0 ? 1.4 : 0)) * u * u;
      return add(add(p, scale(side, u * w)), scale(n, lift));
    });
  });
  model.sheet(material, rows, (i, j) => [i / across, 1 - j / last], up);
}

/** Where a leaf sits: its foot, the way to its tip, where its face looks. */
export interface Seat {
  at: V3;
  way: V3;
  face: V3;
  long: number;
  wide: number;
  /** How far its tip hangs, part of its length. */
  droop?: number;
  /** How far a heart reaches back behind its foot. Default 0.34. */
  lobe?: number;
}
type Put = (x: number, y: number, lift: number) => V3;
function seat({ at, way, face, long, droop = 0.2 }: Seat): { put: Put; n: V3 } {
  const w = unit(way);
  const side = unit(cross(face, w));
  const n = cross(w, side);
  return {
    n,
    put: (x, y, lift) => {
      const p = add(add(add(at, scale(side, x)), scale(w, y)), scale(n, lift));
      const k = Math.max(0, y / long);
      return [p[0], p[1] - droop * long * k * k, p[2]];
    },
  };
}

/** A heart with a drip tip. */
export function heart(model: Grown, material: MaterialId, s: Seat, fine = 1): void {
  const { put, n } = seat(s);
  const [nu, nv] = [Math.round(6 * fine) || 2, Math.round(9 * fine) || 3];
  const rows = Array.from({ length: nv + 1 }, (_, j) => {
    const t = j / nv;
    return Array.from({ length: nu + 1 }, (__, i): V3 => {
      const u = (i / nu) * 2 - 1;
      const a = Math.abs(u);
      const w = s.wide * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t ** 0.8)) ** 0.85;
      // The lobes reach back behind the foot.
      const y = (t - (s.lobe ?? 0.34) * a ** 1.5 * (1 - t) ** 1.6) * s.long;
      return put(u * w, y, (0.22 * a * a - 0.12 * a) * w);
    });
  });
  model.sheet(material, rows, (i, j) => [i / nu, 1 - j / nv], n);
}

const cutOutline: Outline = (t) =>
  Math.max(0.05, Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t ** 0.85))) ** 0.6;

/** A leaf cut into fingers from its rim. */
export function split(model: Grown, material: MaterialId, s: Seat, fingers = 6, flat = 0): void {
  const { put, n } = seat(s);
  const cup = 0.16 * (1 - flat);
  const point = (t: number, a: number, side: number): V3 => {
    const w = s.wide * cutOutline(Math.max(0, Math.min(1, t)));
    const y = t + a * (0.2 * t - 0.17 * (1 - t) ** 2) + 0.04 * a * a;
    return put(side * a * w, y * s.long * 0.94, (cup * a * a - 0.08 * a * (1 - a)) * w);
  };
  const [ns, nt] = [6, 3];
  for (const side of [-1, 1])
    for (let k = 0; k < fingers; k++) {
      const [t0, t1] = [k / fingers, (k + 1) / fingers];
      const mid = (t0 + t1) / 2;
      const rows = Array.from({ length: ns + 1 }, (_, j) => {
        const a = j / ns;
        // Joined near the rib, apart further out, round at the end.
        const free = Math.max(0, (a - 0.42) / 0.58);
        const open = 1 - 0.3 * Math.min(1, free * 2.2) - 0.62 * free ** 6;
        return Array.from({ length: nt + 1 }, (__, i): V3 => {
          const t = mid + ((i / nt) * (t1 - t0) + t0 - mid) * open;
          return point(t, a * (1 - 0.06 * free * Math.abs((i / nt) * 2 - 1)), side);
        });
      });
      model.sheet(
        material,
        rows,
        (i, j) => [0.5 + (side * j * 0.96) / ns / 2, 1 - (t0 + ((t1 - t0) * i) / nt)],
        n,
      );
    }
}
