/**
 * Leaves are cards that each show a whole painted twig. A layer of the leaf atlas holds 2x2 cells; in a
 * cell the twig enters at the middle of the bottom edge (v1) and grows towards v0.
 */
import { add, cross, dot, scale, sub, type V3 } from "@vektor/shell";
import { blend, length, rng, type Soup, unit, UP } from "./grow";

export interface Cell {
  /** 0: leaf atlas A, 1: leaf atlas B. */
  layer: 0 | 1;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

const INSET = 0.004;
const cell = (layer: 0 | 1, i: number): Cell => {
  const [x, y] = [(i % 2) / 2, Math.floor(i / 2) / 2];
  return { layer, u0: x + INSET, v0: y + INSET, u1: x + 0.5 - INSET, v1: y + 0.5 - INSET };
};

export const CELLS = {
  /** A twig with some fifty leaves: a card of about 0.6 m. */
  beech: cell(0, 0),
  /** A twig of a fir, comb upon comb: about 0.6 m. */
  pine: cell(0, 1),
  /** What cards of 1.5 m and more show: a whole bough of either, leaves as small as they are. */
  beechBough: cell(0, 2),
  pineBough: cell(0, 3),
  fern: cell(1, 0),
  bramble: cell(1, 1),
  dryTwig: cell(1, 2),
  bush: cell(1, 3),
} as const;

/** A place at the end of a twig where foliage sits. */
export interface Clump {
  /** The middle of its cards. */
  at: V3;
  /** Which way its twig grows. */
  axis: V3;
  length: number;
  width: number;
  /** 0 in the light .. 7 deep in the crown. */
  shade: number;
}

/** One card of a tree: a clump that knows which way it faces and which heap of leaves it is part of. */
export interface Sprig extends Clump {
  /** About which way it faces. */
  face: V3;
  /** Middle of its heap. */
  heart: V3;
}

/**
 * Orders clumps so that every first part of the list is spread over the whole crown: lower levels
 * of detail take a first part.
 */
export function spread<C extends Clump>(clumps: readonly C[]): C[] {
  const n = clumps.length;
  const [xs, ys, zs] = [0, 1, 2].map((k) =>
    Float64Array.from(clumps, (c) => c.at[k] as number),
  ) as [Float64Array, Float64Array, Float64Array];
  const far = new Float64Array(n).fill(Infinity);
  const out: C[] = [];
  let next = 0;
  while (out.length < n) {
    out.push(clumps[next] as C);
    const [x, y, z] = [xs[next]!, ys[next]!, zs[next]!];
    // Taken: never the farthest again.
    far[next] = -1;
    for (let i = 0; i < n; i++) {
      const d = (xs[i]! - x) ** 2 + (ys[i]! - y) ** 2 + (zs[i]! - z) ** 2;
      if (d < far[i]!) far[i] = d;
      if (far[i]! > far[next]!) next = i;
    }
  }
  return out;
}

export interface Card {
  /** Where the twig enters. */
  base: V3;
  /** Unit, along the twig. */
  axis: V3;
  /** Unit, at right angles to the axis: the side the card faces. */
  face: V3;
  length: number;
  width: number;
  /** How far the tip hangs below the straight line, metres. */
  droop: number;
  shade: number;
}

/**
 * One card: folded along its twig into a shallow V, or flat for the far level. Its normals lean
 * out of the crown, away from `heart`, so that the crown is lit as one body and not card by card.
 */
export function card(out: Soup, c: Card, atlas: Cell, heart: V3, folded: boolean): void {
  const side = cross(c.axis, c.face);
  const columns = folded ? 3 : 2;
  const ids: number[] = [];
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < columns; i++) {
      const x = i / (columns - 1);
      const sink = folded ? Math.abs(x - 0.5) * 0.45 * c.width : 0;
      const [a, s] = [c.length * j, c.width * (x - 0.5)];
      // Written out: nearly every vertex of a tree comes through here.
      const p: V3 = [
        c.base[0] + c.axis[0] * a + side[0] * s - c.face[0] * sink,
        c.base[1] + c.axis[1] * a + side[1] * s - c.face[1] * sink - c.droop * j,
        c.base[2] + c.axis[2] * a + side[2] * s - c.face[2] * sink,
      ];
      const away = unit(sub(p, heart));
      const normal = unit([
        c.face[0] * 0.3 + away[0] * 0.7,
        c.face[1] * 0.3 + away[1] * 0.7,
        c.face[2] * 0.3 + away[2] * 0.7,
      ]);
      const u = atlas.u0 + (atlas.u1 - atlas.u0) * x + c.shade;
      ids.push(out.vertex(p, normal, u, j === 0 ? atlas.v1 : atlas.v0));
    }
  }
  for (let i = 0; i + 1 < columns; i++) {
    const [a, b] = [ids[i] as number, ids[i + 1] as number];
    const [d, e] = [ids[columns + i] as number, ids[columns + i + 1] as number];
    out.tri(a, b, e);
    out.tri(a, e, d);
  }
}

/** A direction at right angles to `axis`, as near to `want` as that allows. */
export function facing(axis: V3, want: V3): V3 {
  const n = sub(want, scale(axis, dot(want, axis)));
  return length(n) > 1e-4 ? unit(n) : unit(cross(axis, [1, 0, 0]));
}

/**
 * The cards of one clump: two crossed ones near by, one far off. `grow` enlarges them when a level
 * has fewer clumps, and pulls them towards `heart` so that the crown does not swell.
 */
export function foliage(
  out: Soup,
  c: Clump,
  atlas: Cell,
  heart: V3,
  grow: number,
  far: boolean,
  index: number,
): void {
  const r = rng(Math.round((c.at[0] * 3 + c.at[1] * 17 + c.at[2] * 41) * 977));
  const from = sub(c.at, heart);
  const d = length(from);
  const pull = d > 0 ? Math.max(0.5, 1 - ((grow - 1) * c.length * 0.45) / d) : 1;
  const at = add(heart, scale(from, pull));
  const outward = unit(from);
  // One card lies with the spray, one stands across it: every side sees one of the two.
  const flat = facing(c.axis, blend([UP, 1], [outward, 0.6]));
  const up = facing(c.axis, blend([outward, 1], [cross(c.axis, flat), r(-1.4, 1.4)]));
  const faces = far ? [index % 3 === 0 ? flat : up] : [flat, up];
  for (const want of faces) {
    const face = dot(want, outward) < 0 ? scale(want, -1) : want;
    const [long, wide] = [c.length * grow, c.width * grow];
    const droop = long * r(0.05, 0.2);
    const base = blend([at, 1], [c.axis, -long / 2], [UP, droop / 2]);
    card(
      out,
      { base, axis: c.axis, face, length: long, width: wide, droop, shade: c.shade },
      atlas,
      heart,
      !far,
    );
  }
}

/**
 * Two triangles for a sprig, bent over the diagonal. Its normals lean out of the heap and out of the crown (`heart`),
 * so that each heap has a light and a dark side of its own and the crown is still round. `grow` as in `foliage`.
 */
export function sprig(out: Soup, c: Sprig, atlas: Cell, heart: V3, grow: number): void {
  const from = sub(c.at, heart);
  const d = length(from);
  const pull = d > 0 ? Math.max(0.5, 1 - ((grow - 1) * c.length * 0.45) / d) : 1;
  const outward = unit(from);
  const turned = facing(c.axis, c.face);
  const lit = blend([unit(sub(c.at, c.heart)), 0.45], [outward, 0.35]);
  const face = dot(turned, lit) < 0 ? scale(turned, -1) : turned;
  const side = cross(c.axis, face);
  const [long, wide] = [c.length * grow, c.width * grow];
  // From its place, so that each is another.
  const luck = Math.abs(Math.sin(c.at[0] * 91.7 + c.at[1] * 37.3 + c.at[2] * 53.9));
  const mirrored = luck * 8 - Math.floor(luck * 8) < 0.5;
  const ids = [0, 1, 2, 3].map((k) => {
    const [x, y] = [k & 1, k >> 1];
    const sink = long * (y === 0 ? 0 : x === 0 ? 0.05 + 0.2 * luck : 0.22 - 0.14 * luck);
    const [a, s] = [long * (y - 0.5), wide * (x - 0.5)];
    const at = (i: 0 | 1 | 2): number =>
      heart[i] + from[i] * pull + c.axis[i] * a + side[i] * s - face[i] * sink;
    const p: V3 = [at(0), at(1), at(2)];
    const own = unit(sub(p, c.heart));
    const normal = unit(blend([own, 0.45], [unit(sub(p, heart)), 0.35], [face, 0.35]));
    const u = mirrored ? 1 - x : x;
    return out.vertex(
      p,
      normal,
      atlas.u0 + (atlas.u1 - atlas.u0) * u + c.shade,
      y === 0 ? atlas.v1 : atlas.v0,
    );
  }) as [number, number, number, number];
  out.tri(ids[0], ids[1], ids[3]);
  out.tri(ids[0], ids[3], ids[2]);
}
