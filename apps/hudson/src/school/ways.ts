/** Ways through the air that frames mark and the instructor flies: down to a field, and once around it. */
import type { Field } from "./fields";

/** Metres along the field, to the right of its middle, and above it. */
export type Point = readonly [along: number, off: number, up: number];

/** Fall of the last part, metres per metre: a little steeper than airliners, usual for light aircraft. */
export const SLOPE = 0.06;
/** Where the way down meets the field. */
export const AIM = 250;
/** Of the circuit: how high, how far aside, and where it turns. Metres. */
const HIGH = 300;
const ASIDE = 1500;
const AWAY = 2800;
const BACK = -1900;

/** Height of the way down at a place along the field. */
export const glide = (along: number): number => Math.max(0, (AIM - along) * SLOPE);

export type WayName = "final" | "circuit" | "spot" | "steep" | "taxi";
/** Metres between two frames. */
export const APART: Readonly<Record<WayName, number>> = {
  final: 260,
  circuit: 330,
  spot: 90,
  steep: 60,
  taxi: 13,
};
/** Corners of the hover taxi over the lawn, metres along and to the right. */
export const SQUARE = [
  [0, 0],
  [40, 0],
  [40, -40],
  [0, -40],
  [0, 0],
] as const;
/** Fall of a way down between houses. */
export const STEEP = 0.24;

const final = (from: number): Point[] => [
  [from, 0, glide(from)],
  [AIM - 200, 0, glide(AIM - 200)],
];

export const WAYS: Readonly<Record<WayName, (field: Field) => readonly Point[]>> = {
  final: () => final(-3600),
  circuit: ({ side }) => [
    [1300, 0, 60],
    [AWAY, 0, 190],
    [AWAY, side * ASIDE, 280],
    [AWAY - 900, side * ASIDE, HIGH],
    // From abeam the threshold on it goes down.
    [AIM, side * ASIDE, HIGH],
    [BACK, side * ASIDE, 205],
    ...final(BACK),
  ],
  /** The helicopter's, down to the middle of the lawn. */
  spot: () => [
    [-900, 0, 90],
    [-300, 0, 45],
    [-40, 0, 12],
  ],
  steep: () => [
    [-420, 0, 420 * STEEP],
    [-20, 0, 20 * STEEP],
  ],
  taxi: () => SQUARE.map(([a, o]) => [a, o, 3.4] as const),
};

/**
 * From anywhere to the start of the last part: beside the runway back to where one turns in, or straight there when
 * one comes from behind. `up`: metres above the field where one is.
 */
export function arrival(along: number, off: number, up: number, field: Field): Point[] {
  const side = Math.abs(off) > 300 ? Math.sign(off) : field.side;
  const start: Point = [along, off, Math.max(up, 60)];
  const last = final(BACK);
  // Far enough behind, and not too far aside: a slanting way in.
  if (along < BACK - 900 - Math.abs(off) * 0.8)
    return [start, [BACK - 500, 0, HIGH * 0.55], ...last];
  const beside = side * Math.max(ASIDE, Math.min(Math.abs(off), 2200));
  const way: Point[] = [start];
  if (Math.abs(off) < 900)
    way.push([along + 700, off, Math.max(up, 200)], [along + 700, beside, HIGH]);
  else if (along > 1500) way.push([Math.min(along - 800, 2500), beside, HIGH]);
  way.push([Math.min(AIM, along - 600), beside, HIGH * 0.95], [BACK, beside, 205], ...last);
  return way;
}

/** Points evenly along a way, its corners cut round. */
export function frames(way: readonly Point[], apart: number, round = 420): Point[] {
  // Each corner becomes a curve between two places on its legs.
  const line: Point[] = [way[0]!];
  const mix = (a: Point, b: Point, t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const far = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i + 1 < way.length; i++) {
    const [a, b, c] = [way[i - 1]!, way[i]!, way[i + 1]!];
    const into = mix(b, a, Math.min(0.5, round / far(a, b)));
    const out = mix(b, c, Math.min(0.5, round / far(b, c)));
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      line.push(mix(mix(into, b, t), mix(b, out, t), t));
    }
  }
  line.push(way.at(-1)!);
  const all: Point[] = [line[0]!];
  let left = apart;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const long = far(a, b);
    for (; left <= long; left += apart) all.push(mix(a, b, long > 0 ? left / long : 0));
    left -= long;
  }
  return all;
}

/** Follows a way: the frame that comes next. A frame counts as passed once one is beyond it or close by. */
export function createFollow(points: readonly Point[]) {
  let next = 0;
  return {
    points,
    get next(): number {
      return next;
    },
    /** One has been put somewhere: goes on with the frame that is nearest. */
    join(along: number, off: number): void {
      let least = Infinity;
      points.forEach(([a, o], i) => {
        const far = Math.hypot(a - along, o - off);
        if (far < least) [least, next] = [far, i];
      });
    },
    /** To where the flight is now, at the latest `ahead` frames on. */
    update(along: number, off: number): void {
      for (let i = next; i < Math.min(points.length, next + 6); i++) {
        const [a, o] = points[i]!;
        const [b, p] = points[Math.min(points.length - 1, i + 1)]!;
        const [c, q] = points[Math.max(0, i - 1)]!;
        const [da, dof] = [b - c, p - q];
        const long = Math.hypot(da, dof) || 1;
        const past = ((along - a) * da + (off - o) * dof) / long;
        const aside = Math.abs((along - a) * -dof + (off - o) * da) / long;
        if (past > -15 && aside < 700) next = i + 1;
      }
    },
  };
}
export type Follow = ReturnType<typeof createFollow>;
