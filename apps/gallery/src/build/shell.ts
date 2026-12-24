/** What every room has: walls with holes, floors, skirting, cornices, the linings of the doors. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { RoomKit } from "../look/kit";
import { cut, HALF, onWall, OPENINGS, type Rect, type RoomId, roomOf, type Side } from "../plan";
import { behind, SIDES, wallPieces } from "./solids";

/** Walls of one material from `y0` up to `top`. */
export function walls(
  r: RoomKit,
  id: RoomId,
  material: MaterialId,
  y0 = 0,
  top = roomOf(id).max[1],
  sides: readonly Side[] = SIDES,
): void {
  for (const side of sides)
    for (const [u0, a, u1, b] of wallPieces(id, side, top)) {
      if (b <= y0) continue;
      const { min, max } = behind(id, side, [u0, Math.max(a, y0), u1, b]);
      r.slab(material, min, max, 0);
    }
}

/** A strip along the walls that stands `out` in front of them: skirting, dado, rail. */
export function strip(
  r: RoomKit,
  id: RoomId,
  material: MaterialId,
  y0: number,
  y1: number,
  out: number,
  bevel = 0.004,
  /** Kept free around the doors. */
  gap = 0,
  sides: readonly Side[] = SIDES,
): void {
  for (const side of sides)
    for (const [u0, a, u1, b] of wallPieces(id, side, roomOf(id).max[1])) {
      if (a > y0 || b < y1) continue;
      // Beside a door the piece ends early; in the corners it runs into the wall.
      const half = behindLength(id, side);
      const from = u0 <= -half ? -half : u0 + gap;
      const to = u1 >= half ? half : u1 - gap;
      if (to - from < 0.02) continue;
      const p = onWall(id, side, from, y0, out);
      const q = onWall(id, side, to, y1, -0.02);
      r.slab(
        material,
        [Math.min(p[0], q[0]), y0, Math.min(p[2], q[2])],
        [Math.max(p[0], q[0]), y1, Math.max(p[2], q[2])],
        bevel,
      );
    }
}
const behindLength = (id: RoomId, side: Side): number => {
  const { min, max } = roomOf(id);
  return (side === "n" || side === "s" ? max[0] - min[0] : max[2] - min[2]) / 2;
};

/**
 * Sweeps a profile around the room. Points are [in front of the wall, height], from the wall below to the
 * middle above. Cornices, coves and coffers.
 */
export function sweep(
  r: RoomKit,
  id: RoomId,
  material: MaterialId,
  profile: readonly (readonly [number, number])[],
  shadow = true,
): void {
  const { min, max } = roomOf(id);
  r.round(material, shadow).grid(
    profile.map(([d, y]): V3[] => [
      [min[0] + d, y, min[2] + d],
      [max[0] - d, y, min[2] + d],
      [max[0] - d, y, max[2] - d],
      [min[0] + d, y, max[2] - d],
    ]),
    true,
  );
}

/** A horizontal sheet with the underside at `y`. */
export function ceiling(
  r: RoomKit,
  id: RoomId,
  material: MaterialId,
  y: number,
  holes: readonly Rect[] = [],
  thick = 0.3,
): void {
  const { min, max } = roomOf(id);
  const whole: Rect = [min[0] - HALF, min[2] - HALF, max[0] + HALF, max[2] + HALF];
  for (const [x0, z0, x1, z1] of cut(whole, holes))
    r.slab(material, [x0, y, z0], [x1, y + thick, z1], 0);
}

/** Floor of a room and of its halves of the doorways. `inlays`: x0, z0, x1, z1 of another material. */
export function floor(
  r: RoomKit,
  id: RoomId,
  material: MaterialId,
  inlays: readonly { rect: Rect; material: MaterialId }[] = [],
): void {
  const { min, max } = roomOf(id);
  const lay = (m: MaterialId, [x0, z0, x1, z1]: Rect): void =>
    r.flat(m).face(
      [
        [x0, 0, z0],
        [x0, 0, z1],
        [x1, 0, z1],
        [x1, 0, z0],
      ],
      [0, 1, 0],
    );
  const whole: Rect = [min[0], min[2], max[0], max[2]];
  const rects = inlays.map((i) => i.rect);
  for (const piece of cut(whole, rects)) lay(material, piece);
  inlays.forEach(({ rect, material: m }, i) => {
    // Later ones lie in earlier ones.
    for (const piece of cut(rect, rects.slice(i + 1))) lay(m, piece);
  });
  for (const o of OPENINGS) {
    if (!o.between.includes(id)) continue;
    const across = o.along === "x" ? 2 : 0;
    const inside = o.at[across] < (min[across] + max[across]) / 2 ? min[across] : max[across];
    const [from, to] = [Math.min(o.at[across], inside), Math.max(o.at[across], inside)];
    const w = o.width / 2;
    lay(
      material,
      o.along === "x" ? [o.at[0] - w, from, o.at[0] + w, to] : [from, o.at[2] - w, to, o.at[2] + w],
    );
  }
}

/** A ring of `width` whose outer edge is `inset` in front of the walls, as four inlays. */
export function ring(
  id: RoomId,
  material: MaterialId,
  inset: number,
  width: number,
): { rect: Rect; material: MaterialId }[] {
  const { min, max } = roomOf(id);
  const [x0, z0, x1, z1] = [min[0] + inset, min[2] + inset, max[0] - inset, max[2] - inset];
  return (
    [
      [x0, z0, x1, z0 + width],
      [x0, z1 - width, x1, z1],
      [x0, z0 + width, x0 + width, z1 - width],
      [x1 - width, z0 + width, x1, z1 - width],
    ] as Rect[]
  ).map((rect) => ({ rect, material }));
}

/** Lines the doorways of a room, its half of the wall, with a casing on the wall. */
export function linings(
  r: RoomKit,
  id: RoomId,
  material: MaterialId,
  { casing = 0.1, out = 0.03, thick = 0.03 } = {},
): void {
  const { min, max } = roomOf(id);
  for (const o of OPENINGS) {
    if (!o.between.includes(id)) continue;
    const alongX = o.along === "x";
    const across = alongX ? 2 : 0;
    const middle = (min[across] + max[across]) / 2;
    // From the middle of the wall towards this room.
    const s = middle > o.at[across] ? 1 : -1;
    const w = o.width / 2;
    const put = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): void => {
      const [a, b] = [o.at[across] + s * d0, o.at[across] + s * d1];
      const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
      const c = o.at[alongX ? 0 : 2];
      r.slab(
        material,
        alongX ? [c + u0, y0, lo] : [lo, y0, c + u0],
        alongX ? [c + u1, y1, hi] : [hi, y1, c + u1],
        0.004,
      );
    };
    for (const k of [-1, 1]) {
      const [a, b] = k < 0 ? [-w, -w + thick] : [w - thick, w];
      put(a, b, 0, o.height, 0, HALF + out);
      if (casing > 0)
        put(
          k < 0 ? -w - casing : w,
          k < 0 ? -w : w + casing,
          0,
          o.height + casing,
          HALF - 0.01,
          HALF + out,
        );
    }
    put(-w + thick, w - thick, o.height - thick, o.height, 0, HALF + out);
    if (casing > 0) put(-w, w, o.height, o.height + casing, HALF - 0.01, HALF + out);
  }
}
