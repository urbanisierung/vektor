/** The stands themselves: rows, aisles, mouths, walls and rails. Roofs: roofs.ts; the outside: facade.ts. */
import type { Shape } from "@vektor/shell/shape";
import type { Club } from "../clubs/list";
import { buildFacade } from "./facade";
import { cuts, type Front, spot } from "./front";
import {
  AISLE,
  blocksOf,
  type Ground,
  isMouth,
  MOUTH,
  RUN,
  type Stand,
  type Tier,
  TURF,
  type V3,
} from "./ground";
import type { Home } from "./homes";
import { brick, concrete, curtain, glow, Kit, line, paint, paving, type Piece, steel } from "./kit";
import { buildRoof } from "./roofs";
import { buildSeats } from "./seats";

const P = { x: 0, z: 0, nx: 0, nz: 0 };
/** A point `s` along a front, `d` behind it, `y` high. */
export function point(front: Front, s: number, d: number, y: number): V3 {
  spot(front, s, d, P);
  return [P.x, y, P.z];
}
/** Where strips along a front are cut: at every knot, every other one when lean. */
export function lengths(front: Front, from: number, to: number, lean: boolean): number[] {
  const all = cuts(front, from, to);
  return lean ? all.filter((_, i) => i % 2 === 0 || i === all.length - 1) : all;
}
/** Along the front from one depth and height to another: it faces up when the depth grows, the pitch when the height does. */
export function strip(
  shape: Shape,
  front: Front,
  list: readonly number[],
  [d0, y0]: readonly [number, number],
  [d1, y1]: readonly [number, number],
): void {
  for (let i = 1; i < list.length; i++) {
    const [l, r] = [list[i - 1]!, list[i]!];
    shape.face([
      point(front, l, d0, y0),
      point(front, r, d0, y0),
      point(front, r, d1, y1),
      point(front, l, d1, y1),
    ]);
  }
}
/** A wall along the front with thickness, open below: its side to the pitch, its top, its back. */
export function wall(
  shape: Shape,
  front: Front,
  list: readonly number[],
  d: number,
  thick: number,
  y0: number,
  y1: number,
): void {
  strip(shape, front, list, [d, y0], [d, y1]);
  strip(shape, front, list, [d, y1], [d + thick, y1]);
  strip(shape, front, list, [d + thick, y1], [d + thick, y0]);
}
/** Metres at depth `d` as a length along the front. */
export function along(front: Front, s: number, d: number, metres: number): number {
  const at = Math.min(front.length - 0.2, Math.max(0.2, s));
  const a = point(front, at - 0.1, d, 0);
  const b = point(front, at + 0.1, d, 0);
  return (metres * 0.2) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.2);
}
/** A rail on posts: `gap` metres from post to post. */
export function rail(
  shape: Shape,
  front: Front,
  from: number,
  to: number,
  d: number,
  y: number,
  high: number,
  gap: number,
  lean: boolean,
): void {
  const list = lengths(front, from, to, lean);
  const at = (s: number, h: number): V3 => point(front, s, d, y + h);
  shape.line(
    list.map((s) => at(s, high)),
    0.024,
  );
  if (lean) return;
  shape.line(
    list.map((s) => at(s, high * 0.55)),
    0.016,
    0.5,
  );
  const n = Math.max(1, Math.round((to - from) / along(front, (from + to) / 2, d, gap)));
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    shape.line([at(s, 0), at(s, high)], 0.02, gap);
  }
}

const CAST = concrete([0.46, 0.45, 0.43]);
/** Where no daylight comes. */
const DARK = concrete([0.075, 0.073, 0.07]);
/** Metres of the passage behind a mouth that one sees. */
const DEEP = 3.2;

const above = ([x, y, z]: V3): V3 => [x, y + 0.95, z];

function tierOf(kit: Kit, stand: Stand, tier: Tier, level: number, home: Home): void {
  const { front } = stand;
  const { lean } = kit;
  const cast = kit.of(CAST);
  const nose = kit.of(paint([0.62, 0.52, 0.12], 0.8));
  const rails = kit.of(line(home.steel));
  const { d, y } = tier;
  const rows = y.length;
  for (let b = 0; b < blocksOf(tier); b++) {
    const [from, to] = [tier.aisles[b]!, tier.aisles[b + 1]!];
    const middle = (from + to) / 2;
    const hole = tier.mouths && b % tier.mouths.every === 0 ? tier.mouths : null;
    const half = hole ? along(front, middle, d + (hole.from + 2) * RUN, MOUTH) : 0;
    const whole = lengths(front, from, to, lean);
    const parts = hole
      ? [lengths(front, from, middle - half, lean), lengths(front, middle + half, to, lean)]
      : [];
    for (let row = 0; row < rows; row++) {
      const at = d + row * RUN;
      const open = isMouth(tier, b, row);
      const after = isMouth(tier, b, row - 1);
      for (const list of open ? parts : [whole])
        strip(cast, front, list, [at, y[row]!], [at + RUN, y[row]!]);
      if (row === 0) continue;
      for (const list of open || after ? parts : [whole])
        strip(cast, front, list, [at, y[row - 1]!], [at, y[row]!]);
    }
    if (hole) mouth(kit, front, tier, hole, middle, half, home);
    // Steps between the rows, with a painted edge.
    if (lean) continue;
    for (let row = 1; row < rows; row++) {
      const at = d + row * RUN;
      const w = along(front, from, at, AISLE / 2);
      const [l, r] = [Math.max(0, from - w), from + w];
      const top = (y[row - 1]! + y[row]!) / 2;
      const list = [l, r];
      strip(cast, front, list, [at - 0.38, y[row - 1]!], [at - 0.38, top - 0.05]);
      strip(nose, front, list, [at - 0.38, top - 0.05], [at - 0.38, top]);
      strip(nose, front, list, [at - 0.38, top], [at - 0.32, top]);
      strip(cast, front, list, [at - 0.32, top], [at, top]);
      for (const [s, side] of [
        [l, -1],
        [r, 1],
      ] as const) {
        const corners = [
          point(front, s, at - 0.38, y[row - 1]!),
          point(front, s, at, y[row - 1]!),
          point(front, s, at, top),
          point(front, s, at - 0.38, top),
        ];
        cast.face(side > 0 ? corners : corners.toReversed());
      }
      strip(nose, front, list, [at, y[row]! - 0.05], [at - 0.003, y[row]! + 0.003]);
      // A handrail in the middle, in pieces of two rows.
      if (row % 4 === 1 && row + 2 < rows) {
        const foot = point(front, from, at + 0.3, y[row]!);
        const end = point(front, from, at + 0.3 + 2 * RUN, y[row + 2]!);
        rails.line([foot, above(foot), above(end), end], 0.021, 4);
      }
    }
  }
  edge(kit, front, tier, level, home);
  if (level > 0) {
    // What one sees of the upper tier from below: the slab, its beams.
    const under = kit.of(CAST);
    const all = lengths(front, 0, front.length, lean);
    strip(under, front, all, [d + rows * RUN, y.at(-1)! - 0.6], [d + 0.4, y[0]! - 0.55]);
    strip(under, front, all, [d + 0.4, y[0]! - 0.55], [d - 0.2, y[0]! - 0.55]);
    if (!lean)
      for (const s of tier.aisles) {
        const [a, c] = [
          point(front, s, d + 0.3, y[0]! - 0.9),
          point(front, s, d + rows * RUN, y.at(-1)! - 1.2),
        ];
        under.bar(a, c, 0.45, 0.9, true);
      }
  }
}

/** The wall before the first row, or the edge of the upper tier: cast, dressed in the club's colour, with a rail. */
function edge(kit: Kit, front: Front, { d, y }: Tier, level: number, home: Home): void {
  const all = lengths(front, 0, front.length, kit.lean);
  const foot = y[0]!;
  const [low, high] = level ? [foot - 0.55, foot + 0.62] : [0, foot + 0.5];
  wall(kit.of(CAST), front, all, d - 0.2, 0.2, low, high);
  const cloth = kit.of(steel(home.accent));
  const thin = kit.of(steel(home.seats[0]));
  if (level) {
    strip(cloth, front, all, [d - 0.24, low + 0.12], [d - 0.24, high - 0.18]);
    strip(thin, front, all, [d - 0.245, high - 0.18], [d - 0.245, high - 0.06]);
  } else {
    // Padding, for who slides that far.
    strip(cloth, front, all, [d - 0.27, 0.12], [d - 0.27, high - 0.1]);
    strip(cloth, front, all, [d - 0.27, high - 0.1], [d - 0.2, high - 0.02]);
    strip(thin, front, all, [d - 0.275, high - 0.42], [d - 0.275, high - 0.3]);
  }
  rail(
    kit.of(line(home.steel)),
    front,
    0,
    front.length,
    d - 0.1,
    high,
    foot + 1.05 - high,
    1.6,
    kit.lean,
  );
}

/** An opening through which people come up into the rows. */
function mouth(
  kit: Kit,
  front: Front,
  { d, y }: Tier,
  hole: { from: number; rows: number },
  middle: number,
  half: number,
  home: Home,
): void {
  const cast = kit.of(CAST);
  const first = d + hole.from * RUN;
  const end = first + hole.rows * RUN;
  const floor = y[hole.from]!;
  const last = Math.min(y.length - 1, hole.from + hole.rows);
  const top = y[last]! + 0.95;
  const [l, r] = [middle - half, middle + half];
  const at = (s: number, dd: number, yy: number): V3 => point(front, s, dd, yy);
  const list = [l, r];
  strip(cast, front, list, [first, floor], [end, floor]);
  strip(kit.of(DARK), front, list, [end, floor], [end + DEEP, floor]);
  // The back wall over the door, and what one sees through it.
  const door = Math.min(floor + 2.35, top - 0.35);
  strip(cast, front, list, [end, door], [end, top]);
  strip(cast, front, list, [end, top], [end + 0.14, top]);
  strip(cast, front, list, [end + 0.14, top], [end + 0.14, y[last]!]);
  strip(
    kit.of(glow([0.035, 0.035, 0.034], [0.5, 0.42, 0.3])),
    front,
    list,
    [end + DEEP, floor],
    [end + DEEP, door],
  );
  strip(kit.of(DARK), front, list, [end + DEEP, door], [end, door]);
  const by = along(front, middle, end, 0.14);
  for (const side of [-1, 1]) {
    const [inner, outer] = side < 0 ? [l, l - by] : [r, r + by];
    const face = (points: V3[], out: number, on = cast): void => {
      const [a, b] = [at(middle, first, 0), at(middle + out, first, 0)];
      on.facing(points, [b[0] - a[0], 0, b[2] - a[2]]);
    };
    // Its sides rise with the rows; the top of the wall is a metre over them.
    const rim = (s: number): V3[] => [at(s, first, floor + 0.95), at(s, end + 0.14, top)];
    face(
      [
        at(inner, first, floor),
        at(inner, end, floor),
        at(inner, end, top),
        at(inner, first, floor + 0.95),
      ],
      -side,
    );
    face(
      [
        at(outer, first, floor - 0.3),
        at(outer, end, y[last]! - 0.3),
        rim(outer)[1]!,
        rim(outer)[0]!,
      ],
      side,
    );
    cast.facing([rim(inner)[0]!, rim(inner)[1]!, rim(outer)[1]!, rim(outer)[0]!], [0, 1, 0]);
    cast.facing(
      [
        at(inner, first, floor),
        at(outer, first, floor),
        at(outer, first, floor + 0.95),
        at(inner, first, floor + 0.95),
      ],
      [-P.nx, 0, -P.nz],
    );
    face(
      [
        at(inner, end, floor),
        at(inner, end + DEEP, floor),
        at(inner, end + DEEP, door),
        at(inner, end, door),
      ],
      -side,
      kit.of(DARK),
    );
  }
  if (!kit.lean) {
    // The number of the gate would be written here: a sign that is lit from within.
    const sign = kit.of(glow(home.accent, [0.5, 0.5, 0.5]));
    const w = half * 0.45;
    strip(
      sign,
      front,
      [middle - w, middle + w],
      [end - 0.05, door + 0.12],
      [end - 0.05, Math.min(top - 0.08, door + 0.5)],
    );
  }
}

/** Glass-fronted rooms between the tiers. */
function boxes(kit: Kit, { front, tiers }: Stand): void {
  const [lower, upper] = tiers;
  if (!lower || !upper) return;
  const d = lower.d + lower.y.length * RUN - 0.05;
  const [low, high] = [lower.y.at(-1)! + 0.02, upper.y[0]! - 0.5];
  const all = lengths(front, 0, front.length, kit.lean);
  const glass = kit.of(curtain([0.9, 1, 1.05]));
  let u = 0;
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [point(front, all[i - 1]!, d, low), point(front, all[i]!, d, low)];
    const wide = Math.hypot(b[0] - a[0], b[2] - a[2]) / 12;
    const up = (p: V3): V3 => [p[0], high, p[2]];
    // The upper part of a storey of the texture: panes from knee to ceiling.
    glass.face(
      [a, b, up(b), up(a)],
      [
        [u, 0.245],
        [u + wide, 0.245],
        [u + wide, 0.01],
        [u, 0.01],
      ],
    );
    u += wide;
  }
}

/** Where a stand ends beside a gap: its profile, closed by a wall. */
function ends(kit: Kit, stand: Stand, home: Home): void {
  const { front, tiers } = stand;
  if (front.closed) return;
  const side = kit.of(home.wall.windows ? brick([0.4, 0.36, 0.32]) : home.wall);
  for (const s of [0, front.length]) {
    const [a, b] = [point(front, front.length / 2, 0, 0), point(front, s, 0, 0)];
    const n: V3 = [b[0] - a[0], 0, b[2] - a[2]];
    tiers.forEach((tier, level) => {
      tier.y.forEach((y, row) => {
        const d = tier.d + row * RUN;
        // Under an upper tier the lower one's wall ends at its own rows.
        const foot = level === 0 ? 0 : Math.max(0, d < tier.d + 3.2 ? y - 0.9 : 0);
        side.facing(
          [
            point(front, s, d, foot),
            point(front, s, d + RUN, foot),
            point(front, s, d + RUN, y + 1),
            point(front, s, d, y + 1 - (row ? y - tier.y[row - 1]! : 0)),
          ],
          n,
        );
      });
    });
  }
}

function pavement(kit: Kit, ground: Ground): void {
  const shape = kit.of(paving([0.3, 0.29, 0.28]), { castsShadow: false });
  const r = 141;
  const shore = ground.kind === "harbour" ? 100 : Infinity;
  const edgeOf = Array.from({ length: 96 }, (_, i): [number, number] => {
    const a = (i / 96) * Math.PI * 2;
    return [Math.min(shore, Math.cos(a) * r), Math.sin(a) * r];
  });
  const [x, z] = [TURF.x - 0.3, TURF.z - 0.3];
  shape.flat(edgeOf, -0.012, true, [
    [
      [-x, -z],
      [x, -z],
      [x, z],
      [-x, z],
    ],
  ]);
}

export function buildStands(ground: Ground, home: Home, club: Club, lean: boolean): Piece[] {
  const kit = new Kit(lean);
  for (const stand of ground.stands) {
    stand.tiers.forEach((tier, level) => tierOf(kit, stand, tier, level, home));
    boxes(kit, stand);
    ends(kit, stand, home);
  }
  pavement(kit, ground);
  const seats = buildSeats(kit, ground, home);
  buildFacade(kit, ground, home);
  buildRoof(kit, ground, home, club);
  return [...kit.pieces(), ...seats];
}
