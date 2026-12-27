/**
 * Steep steps of a stadium in one piece along a line that bends: two tiers of concrete with painted sections, a colonnade behind them. The
 * bays of models/tribunes.ts are straight; this one goes round corners. A circuit's file gives its lines, `Venue.bowls`.
 */
import { type P2, Shape, type V3 } from "@vektor/shell/shape";
import type { Ground } from "../part";
import { Print, printed } from "./brands";
import { heightAt, Taken } from "./ground";
import { cast, DARK, paint, type Piece, print, seats, STEEL, type Stuff } from "./kit";
import { SEAT } from "./places";

export interface Bowl {
  /** Corners of its front, x and z in the world, and the radius that rounds each. It rises to the right of who walks along it. */
  readonly front: readonly (readonly [number, number, number?])[];
  /** Shells of concrete over the upper tier: `models/anahuac.ts`. */
  readonly shells?: boolean;
}
/** A line across it, from bay to bay or in the middle of one that is bent. */
export interface Station {
  x: number;
  z: number;
  /** Level, away from the field. */
  out: P2;
  /** Metres along the front. */
  t: number;
  /** A gangway runs up here. */
  way: boolean;
}
export interface LaidBowl {
  stations: Station[];
  /** Of its foot. */
  y: number;
  bowl: Bowl;
}

const BAY = 12;
/** Metres from the front at which a bay in a bend is as wide as others. */
const FAIR = 12;
const TREAD = 0.8;
const TIERS = [
  { rows: 13, w: 1.8, y: 2.3, rise: 0.42 },
  { rows: 17, w: 14.2, y: 10, rise: 0.56 },
] as const;
const DECK = 1.88;
/** Of the walk between the tiers and the one at the top. */
const [WALK, TOP] = [7.34, 18.96];
const CROWN = 20.3;
/** From the front to the outer feet of its frames. */
export const BOWL_DEPTH = 32.5;
/** Half a gangway. */
const WAY = 0.7;

export const bowlRows = TIERS.flatMap(({ rows, w, y, rise }) =>
  Array.from({ length: rows }, (_, i) => ({ w: w + i * TREAD, y: y + i * rise, rise })),
);

/** Its line cut into bays, corners rounded. */
export function stationsOf({ front }: Bowl): Station[] {
  const out: Station[] = [];
  let t = 0;
  const put = (x: number, z: number, way: P2, gang: boolean): void => {
    const last = out.at(-1);
    if (last) {
      const far = Math.hypot(x - last.x, z - last.z);
      if (far < 0.05) return;
      t += far;
    }
    out.push({ x, z, out: [-way[1], way[0]], t, way: gang });
  };
  let from: P2 = [front[0]![0], front[0]![1]];
  for (let i = 1; i < front.length; i++) {
    const [cx, cz, r = 0] = front[i]!;
    const next = front[i + 1];
    const long = Math.hypot(cx - from[0], cz - from[1]);
    const a: P2 = [(cx - from[0]) / long, (cz - from[1]) / long];
    let [cut, turn] = [0, 0];
    let b = a;
    if (next) {
      const far = Math.hypot(next[0] - cx, next[1] - cz);
      b = [(next[0] - cx) / far, (next[1] - cz) / far];
      turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
      cut = r * Math.tan(Math.abs(turn) / 2);
    }
    const run = long - cut;
    const bays = Math.max(1, Math.round(run / BAY));
    for (let k = 0; k <= bays; k++) {
      const d = (run * k) / bays;
      put(from[0] + a[0] * d, from[1] + a[1] * d, a, true);
    }
    if (!next) break;
    const [sx, sz] = [cx - a[0] * cut, cz - a[1] * cut];
    // The middle of the bend lies on the field's side when it turns left, against the clock as seen from above.
    const s = Math.sign(turn);
    const m: P2 = [sx - a[1] * r * s, sz + a[0] * r * s];
    const n = Math.max(1, Math.round((Math.abs(turn) * (r - s * FAIR)) / BAY));
    for (let k = 1; k < n * 2; k++) {
      const v = (turn * k) / (n * 2);
      const [c, q] = [Math.cos(v), Math.sin(v)];
      const [dx, dz] = [sx - m[0], sz - m[1]];
      put(
        m[0] + dx * c - dz * q,
        m[1] + dx * q + dz * c,
        [a[0] * c - a[1] * q, a[0] * q + a[1] * c],
        k % 2 === 0,
      );
    }
    from = [cx + b[0] * cut, cz + b[1] * cut];
  }
  return out;
}

const made = new WeakMap<Ground["heights"], LaidBowl[]>();
export const bowlsIn = (ground: Ground): readonly LaidBowl[] => made.get(ground.heights) ?? [];

/** Level ground under it; called by `prepare`. */
export function bedBowls(
  bowls: readonly Bowl[],
  ground: Ground,
  taken: Uint8Array,
  free: Float32Array,
): void {
  const { side, spacing, heights } = ground;
  const half = ((side - 1) * spacing) / 2;
  made.set(
    heights,
    bowls.map((bowl) => {
      const stations = stationsOf(bowl);
      const y =
        stations.reduce((sum, s) => sum + heightAt(ground, s.x + s.out[0], s.z + s.out[1]), 0) /
        stations.length;
      return { stations, y, bowl };
    }),
  );
  for (const { stations, y } of bowlsIn(ground)) {
    const near = new Map<number, number>();
    for (let n = 1; n < stations.length; n++) {
      const [a, b] = [stations[n - 1]!, stations[n]!];
      for (let k = 0; k <= 8; k++)
        for (let w = -10; w <= BOWL_DEPTH + 10; w += 2) {
          const [x, z] = between(a, b, k / 8, w);
          const i = Math.round((z + half) / spacing) * side + Math.round((x + half) / spacing);
          const off = Math.max(0, -1 - w, w - BOWL_DEPTH - 1);
          near.set(i, Math.min(near.get(i) ?? Infinity, off));
        }
    }
    for (const [i, off] of near) {
      const v = 1 - off / 11;
      heights[i] = heights[i]! + (y - 0.05 - heights[i]!) * v * v * (3 - 2 * v) * free[i]!;
      if (off < 2) taken[i] = Taken.built;
    }
  }
}

const at = (s: Station, w: number, y: number): V3 => [s.x + s.out[0] * w, y, s.z + s.out[1] * w];
const between = (a: Station, b: Station, f: number, w: number): P2 => {
  const [p, q] = [at(a, w, 0), at(b, w, 0)];
  return [p[0] + (q[0] - p[0]) * f, p[2] + (q[2] - p[2]) * f];
};

/** Calls `sit` for every seat: x, y over the foot, z, the way it looks, its row, and which bay. */
export function seatsOf(
  { stations }: LaidBowl,
  sit: (x: number, y: number, z: number, yaw: number, row: number, bay: number) => void,
): void {
  let bay = 0;
  for (let n = 1; n < stations.length; n++) {
    const [a, b] = [stations[n - 1]!, stations[n]!];
    const [ox, oz] = [a.out[0] + b.out[0], a.out[1] + b.out[1]];
    // Models look along -z, so 0 looks north.
    const yaw = (Math.atan2(ox, oz) + Math.PI * 2) % (Math.PI * 2);
    bowlRows.forEach(({ w, y }, row) => {
      const [p, q] = [between(a, b, 0, w + 0.45), between(a, b, 1, w + 0.45)];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [from, to] = [a.way ? WAY : 0, long - (b.way ? WAY : 0)];
      for (let d = from + SEAT / 2; d < to; d += SEAT)
        sit(p[0] + ((q[0] - p[0]) * d) / long, y, p[1] + ((q[1] - p[1]) * d) / long, yaw, row, bay);
    });
    if (b.way) bay++;
  }
}

const CONCRETE = cast([0.4, 0.375, 0.34]);
const STEPS = cast([0.25, 0.235, 0.215]);
const INNER = cast([0.12, 0.112, 0.105]);
/** Pink, orange, marigold, turquoise, green, violet: walls between the frames, and the sections' seats. */
const PAINTS: readonly (readonly [number, number, number])[] = [
  [0.62, 0.035, 0.2],
  [0.72, 0.17, 0.02],
  [0.76, 0.42, 0.03],
  [0.02, 0.36, 0.36],
  [0.05, 0.27, 0.07],
  [0.2, 0.06, 0.36],
];
const DULL = 0.55;
const WALLS = PAINTS.map((c) => paint([...c], 0.75));
const SEATS = PAINTS.map(([r, g, b]) => seats([r * DULL, g * DULL, b * DULL]));
const paintOf = (i: number): Stuff => WALLS[i % WALLS.length]!;
const seatOf = (i: number): Stuff => SEATS[i % SEATS.length]!;
/** Bays that share a colour and a mesh. */
const SECTION = 4;

export function piecesOfBowl({ stations, y: foot }: LaidBowl, lean: boolean): Piece[] {
  const out: Piece[] = [];
  let shapes = new Map<Stuff, Shape>();
  const of = (stuff: Stuff): Shape => {
    let shape = shapes.get(stuff);
    if (!shape) shapes.set(stuff, (shape = new Shape(stuff.repeat)));
    return shape;
  };
  const flush = (): void => {
    for (const [stuff, shape] of shapes) if (shape.triangles) out.push({ stuff, ...shape.build() });
    shapes = new Map();
  };
  const y = (h: number): number => foot + h;
  let bay = 0;
  let section = 0;
  let [seat, wall] = [seatOf(0), paintOf(0)];
  for (let n = 1; n < stations.length; n++) {
    const [a, b] = [stations[n - 1]!, stations[n]!];
    const back: V3 = [a.out[0] + b.out[0], 0, a.out[1] + b.out[1]];
    const ahead: V3 = [-back[0], 0, -back[2]];
    /** From one depth and height to another, all along the piece. */
    const band = (stuff: Stuff, [w0, y0]: P2, [w1, y1]: P2, way: V3): void =>
      of(stuff).facing(
        [at(a, w0, y(y0)), at(b, w0, y(y0)), at(b, w1, y(y1)), at(a, w1, y(y1))],
        way,
      );
    const up: V3 = [0, 1, 0];

    // The front: a wall with boards, a deck behind its parapet.
    band(CONCRETE, [0, -3], [0, DECK + 0.95], ahead);
    band(CONCRETE, [0, DECK + 0.95], [0.25, DECK + 0.95], up);
    band(CONCRETE, [0.25, DECK + 0.95], [0.25, DECK], back);
    band(STEPS, [0.25, DECK], [TIERS[0].w, DECK], up);
    const wide = Math.hypot(b.x - a.x, b.z - a.z);
    if (wide > 8) {
      const [m0, m1] = [0.06, 0.94].map((f) => between(a, b, f, -0.03)) as [P2, P2];
      of(print).face(
        [
          [m1[0], y(0.55), m1[1]],
          [m0[0], y(0.55), m0[1]],
          [m0[0], y(DECK + 0.55), m0[1]],
          [m1[0], y(DECK + 0.55), m1[1]],
        ],
        printed(Print.sponsor(bay % 8)),
      );
    }

    // Steps with seats.
    bowlRows.forEach(({ w, y: h, rise }, row) => {
      band(STEPS, [w, h - rise], [w, h], ahead);
      band(STEPS, [w, h], [w + TREAD, h], up);
      if (lean && row % 2) return;
      const [p, q] = [between(a, b, 0, w + 0.66), between(a, b, 1, w + 0.66)];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [f0, f1] = [a.way ? WAY / long : 0, 1 - (b.way ? WAY / long : 0)];
      const strip = ([w0, y0]: P2, [w1, y1]: P2, low: number, top: number): void => {
        const line = (d: number, high: number): [V3, V3] => {
          const [s, e] = [between(a, b, f0, d), between(a, b, f1, d)];
          return [
            [s[0], y(high), s[1]],
            [e[0], y(high), e[1]],
          ];
        };
        const [[s0, e0], [s1, e1]] = [line(w0, y0), line(w1, y1)];
        const u = ((f1 - f0) * long) / 4;
        of(seat).face(
          [e0, s0, s1, e1],
          [
            [0, low],
            [u, low],
            [u, top],
            [0, top],
          ],
        );
      };
      strip([w + 0.66, h + 0.43], [w + 0.72, h + 0.85], 0.25, 0);
      if (!lean) strip([w + 0.3, h + 0.43], [w + 0.66, h + 0.44], 0.5, 0.25);
    });

    // Between the tiers a walk, and doors into the dark under the upper one.
    const second = TIERS[1];
    const low = second.y - second.rise;
    band(STEPS, [TIERS[0].w + TIERS[0].rows * TREAD, WALK], [second.w, WALK], up);
    band(CONCRETE, [second.w, WALK], [second.w, low], ahead);
    band(wall, [second.w - 0.04, low - 0.55], [second.w - 0.04, low + 0.95], ahead);
    band(wall, [second.w - 0.04, low + 0.95], [second.w + 0.1, low + 0.95], up);
    if (wide > 5) {
      const dark = of(DARK);
      const [s, e] = [0.38, 0.62].map((f) => between(a, b, f, second.w - 0.03)) as [P2, P2];
      dark.facing(
        [
          [s[0], y(WALK), s[1]],
          [e[0], y(WALK), e[1]],
          [e[0], y(low - 0.6), e[1]],
          [s[0], y(low - 0.6), s[1]],
        ],
        ahead,
      );
    }

    // The walk at the top, its parapet, and the wall behind: painted fields between the frames over an open ground floor.
    const end = second.w + second.rows * TREAD;
    band(STEPS, [end, TOP], [end + 1.5, TOP], up);
    band(CONCRETE, [end + 1.5, TOP], [end + 1.5, CROWN], ahead);
    band(CONCRETE, [end + 1.5, CROWN], [end + 1.9, CROWN], up);
    band(CONCRETE, [end + 1.9, CROWN], [end + 1.9, CROWN - 1.5], back);
    band(wall, [end + 1.6, CROWN - 1.5], [end + 1.6, 9.6], back);
    band(CONCRETE, [end + 1.9, 9.6], [end + 1.9, 8.4], back);
    band(CONCRETE, [end + 1.6, 9.6], [end + 1.9, 9.6], up);
    band(paintOf(section + 2), [end + 1.6, 8.4], [end + 1.6, 4.8], back);
    band(CONCRETE, [end + 1.9, 4.8], [end + 1.9, 3.7], back);
    band(CONCRETE, [end + 1.6, 4.8], [end + 1.9, 4.8], up);
    // The ground floor lies in the shade of the steps.
    band(INNER, [20, -0.2], [20, 9], back);
    band(INNER, [20, 9], [end + 1.6, 3.7], [0, -1, 0]);
    // Frames: a leg that leans in, one every six metres.
    const legs = lean || wide < 8 ? [0] : [0, 0.5];
    for (const f of legs) {
      const [p, q, r] = [
        between(a, b, f, BOWL_DEPTH - 0.6),
        between(a, b, f, end + 1.9),
        between(a, b, f, end + 1.3),
      ];
      const cut = (y0: P2, h0: number, y1: P2, h1: number, thick: number): void =>
        void of(CONCRETE).bar([y0[0], y(h0), y0[1]], [y1[0], y(h1), y1[1]], 0.55, thick, true);
      cut(p, -1, q, CROWN - 0.7, 0.9);
      if (!lean) cut(r, 3.6, p, 0.4, 0.5);
    }
    // Rails up the gangways of the upper tier.
    if (!lean && a.way) {
      const rail = of(STEEL);
      rail.bar(at(a, second.w + 0.4, y(second.y + 0.95)), at(a, end, y(TOP + 0.95)), 0.06);
      for (let k = 1; k < second.rows; k += 4)
        rail.bar(
          at(a, second.w + k * TREAD, y(second.y + k * second.rise)),
          at(a, second.w + k * TREAD, y(second.y + k * second.rise + 0.95)),
          0.05,
        );
    }
    if (n === 1 || n === stations.length - 1) {
      // Its open end: a cheek that follows the steps, painted.
      const s = n === 1 ? a : b;
      const away: V3 = n === 1 ? [a.x - b.x, 0, a.z - b.z] : [b.x - a.x, 0, b.z - a.z];
      const face = (points: readonly P2[], stuff: Stuff): void =>
        of(stuff).facing(
          points.map(([w, h]) => at(s, w, y(h))),
          away,
        );
      const first = TIERS[0];
      const top = first.y + first.rows * first.rise;
      const fall = first.w + first.rows * TREAD;
      face(
        [
          [0, -3],
          [first.w, -3],
          [first.w, DECK + 0.95],
          [0, DECK + 0.95],
        ],
        CONCRETE,
      );
      face(
        [
          [first.w, -3],
          [fall, -3],
          [fall, top + 0.6],
          [first.w, first.y + 0.9],
        ],
        CONCRETE,
      );
      face(
        [
          [fall, -3],
          [second.w, -3],
          [second.w, low + 0.95],
          [fall, WALK + 0.6],
        ],
        CONCRETE,
      );
      face(
        [
          [second.w, 3],
          [end, 3],
          [end, TOP + 1],
          [second.w, second.y + 1],
        ],
        wall,
      );
      face(
        [
          [second.w, -3],
          [20, -3],
          [20, 3],
          [second.w, 3],
        ],
        CONCRETE,
      );
      face(
        [
          [end, 3],
          [end + 1.9, 3],
          [end + 1.9, CROWN],
          [end, CROWN],
        ],
        CONCRETE,
      );
    }
    if (b.way && ++bay % SECTION === 0) {
      flush();
      section++;
      [seat, wall] = [seatOf(section), paintOf(section)];
    }
  }
  flush();
  return out;
}
/** Where shells of concrete stand, their feet at the front's line: even along the line where their front edges meet. */
export const SHELL = { wide: 12, before: 15.5, behind: 31, foot: 29.6 } as const;
export function shellsOf({
  stations,
  y,
  bowl,
}: LaidBowl): { x: number; y: number; z: number; yaw: number }[] {
  if (!bowl.shells) return [];
  const out = [];
  let left = SHELL.wide / 2;
  for (let n = 1; n < stations.length; n++) {
    const [a, b] = [stations[n - 1]!, stations[n]!];
    const [p, q] = [between(a, b, 0, SHELL.before), between(a, b, 1, SHELL.before)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let d = left;
    for (; d < long; d += SHELL.wide + 0.25) {
      const f = d / long;
      const [ox, oz] = [a.out[0] + (b.out[0] - a.out[0]) * f, a.out[1] + (b.out[1] - a.out[1]) * f];
      const [x, z] = between(a, b, f, 0);
      out.push({ x, y, z, yaw: (Math.atan2(ox, oz) + Math.PI * 2) % (Math.PI * 2) });
    }
    left = d - long;
  }
  return out;
}

/** For the tests: all that its foot covers. */
export const footOf = (laid: LaidBowl): P2[] =>
  laid.stations.flatMap((s) =>
    [0, 8, 16, 24, BOWL_DEPTH].map((w): P2 => [s.x + s.out[0] * w, s.z + s.out[1] * w]),
  );
