/** Furniture and fittings that several rooms share. */
import type { V3 } from "@vektor/shell";
import { glyphs, textWidth } from "@vektor/shell";
import type { MaterialId } from "@vektor/engine";
import type { RoomKit } from "../look/kit";
import { local, type RoomId } from "../plan";
import { BENCHES, type Bench } from "../build/things";

export const benchesOf = (id: RoomId): readonly Bench[] => BENCHES.filter((b) => b.room === id);

/** A tufted leather bench on a timber frame. */
export function leatherBench(r: RoomKit, b: Bench, leather: MaterialId, legs: MaterialId): void {
  const [w, l, h] = b.size;
  const [cx, cz] = [b.x, b.z];
  const long = l > w;
  const [major, minor] = long ? [l, w] : [w, l];
  const at = (u: number, y: number, v: number): V3 =>
    long ? [cx + v, y, cz + u] : [cx + u, y, cz + v];
  const box = (
    m: MaterialId,
    u: number,
    y: number,
    v: number,
    hu: number,
    hy: number,
    hv: number,
    bevel = 0.004,
  ): void => r.flat(m).box(at(u, y, v), long ? [hv, hy, hu] : [hu, hy, hv], bevel);
  // Cushion: a pillow surface pulled in at its buttons.
  const top = h;
  const nu = Math.round(major / 0.035);
  const nv = Math.round(minor / 0.035);
  const [cu, cv] = [Math.round(major / 0.3), Math.max(2, Math.round(minor / 0.3))];
  const m = r.round(leather);
  const height = (s: number, t: number): number => {
    const edge =
      Math.min(1, Math.min(s, 1 - s) * major * 14) ** 0.5 *
      Math.min(1, Math.min(t, 1 - t) * minor * 14) ** 0.5;
    const seam = Math.abs(Math.sin(s * cu * Math.PI)) * Math.abs(Math.sin(t * cv * Math.PI));
    return top - 0.045 + 0.03 * edge + 0.022 * edge * seam ** 0.35;
  };
  const rows: V3[][] = [];
  for (let j = 0; j <= nv; j++) {
    const row: V3[] = [];
    for (let i = 0; i <= nu; i++) {
      const [s, t] = [i / nu, j / nv];
      row.push(at((s - 0.5) * major, height(s, t), (t - 0.5) * minor));
    }
    rows.push(row);
  }
  // Rows must run so that the surface looks up in both directions of the bench.
  m.grid(long ? rows : rows.toReversed());
  box(leather, 0, h - 0.085, 0, major / 2, 0.042, minor / 2, 0.012);
  box(legs, 0, h - 0.145, 0, major / 2 - 0.03, 0.02, minor / 2 - 0.03);
  for (const u of [-1, 1])
    for (const v of [-1, 1])
      box(
        legs,
        u * (major / 2 - 0.1),
        (h - 0.165) / 2,
        v * (minor / 2 - 0.07),
        0.024,
        (h - 0.165) / 2,
        0.024,
      );
}

/** A solid block to sit on, of stone or wood. */
export function blockBench(r: RoomKit, b: Bench, top: MaterialId, foot: MaterialId): void {
  const [w, l, h] = b.size;
  r.flat(top).box([b.x, h - 0.06, b.z], [w / 2, 0.06, l / 2], 0.008);
  const long = l > w;
  for (const s of [-1, 1])
    r.flat(foot).box(
      long
        ? [b.x, (h - 0.12) / 2, b.z + s * (l / 2 - 0.32)]
        : [b.x + s * (w / 2 - 0.32), (h - 0.12) / 2, b.z],
      long ? [w / 2 - 0.06, (h - 0.12) / 2, 0.14] : [0.14, (h - 0.12) / 2, l / 2 - 0.06],
      0.005,
    );
}

/** Letters that stand on a wall, centred on `at`. */
export function lettering(
  r: RoomKit,
  material: MaterialId,
  text: string,
  at: V3,
  yaw: number,
  size: number,
  deep = 0.02,
): void {
  const half = textWidth(text, size) / 2;
  const u = local([0, 0, 0], yaw, 1, 0, 0);
  const middle = local(at, yaw, 0, 0, deep / 2);
  for (const polygon of glyphs(text, size))
    r.flat(material).prism(
      polygon.map(([x, y]) => [x - half, y - size / 2] as const),
      middle,
      u,
      [0, 1, 0],
      deep / 2,
    );
}

/** A stanchion with a cap, and the velvet between two of them. */
export function rope(r: RoomKit, a: V3, b: V3): void {
  for (const p of [a, b]) {
    r.round(r.m.brass).lathe(
      [
        [0, 0],
        [0, 0.16],
        [0.012, 0.16],
        [0.03, 0.05],
        [0.045, 0.021],
        [0.92, 0.021],
        [0.925, 0.032],
        [0.95, 0.032],
        [0.96, 0.02],
        [0.985, 0.034],
        [1.01, 0.02],
        [1.015, 0],
      ]
        .map(([y, d]) => [y!, d!] as const)
        .toReversed(),
      20,
      p,
      "y",
    );
  }
  const points = Array.from({ length: 17 }, (_, i): V3 => {
    const t = i / 16;
    return [a[0] + (b[0] - a[0]) * t, 0.93 - 0.26 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  });
  r.round(r.m.velvet).pipe(points, 0.019, 10);
}
