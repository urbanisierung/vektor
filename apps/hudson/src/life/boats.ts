/** Boats on their rounds of the harbour and the rivers, as lane records. */
import { collector } from "./records";
import type { Records } from "./records";
import { Lane } from "./table";

type Point = readonly [number, number];

const place = ([lon, lat]: Point): Point => [(lon + 73.97) * 84358, (40.73 - lat) * 111050];

/** There and back along a line, or a loop as it is. Longitude and latitude. */
export interface Route {
  lane: number;
  loop?: boolean;
  /** Instead of that of all: a narrow canal. */
  apart?: number;
  line: readonly Point[];
}
/** Metres now, and how far the two ways of a line keep from its middle. */
export interface Waters {
  routes: readonly Route[];
  apart: number;
}

const WHITEHALL: Point = [-74.0125, 40.7005];
const ST_GEORGE: Point = [-74.0725, 40.6435];

const ROUTES: readonly Route[] = [
  { lane: Lane.ferry, line: [WHITEHALL, [-74.0672, 40.6513], ST_GEORGE] },
  {
    lane: Lane.smallFerry,
    line: [
      [-74.0051, 40.7041],
      [-73.9982, 40.7041],
      [-73.9738, 40.7113],
      [-73.9629, 40.7421],
    ],
  },
  {
    lane: Lane.smallFerry,
    line: [
      [-73.9612, 40.744],
      [-73.9624, 40.7516],
      [-73.9425, 40.7734],
      [-73.9389, 40.7727],
      [-73.938, 40.772],
    ],
  },
  {
    lane: Lane.tug,
    line: [
      [-74.0101, 40.6979],
      [-73.993, 40.706],
      [-73.9731, 40.7113],
      [-73.961, 40.7467],
      [-73.9425, 40.7675],
      [-73.9387, 40.7711],
      [-73.9389, 40.7761],
    ],
  },
  {
    lane: Lane.tug,
    line: [
      [-74.02, 40.6999],
      [-74.021, 40.7345],
      [-74.0006, 40.7743],
      [-73.956, 40.84],
    ],
  },
  {
    lane: Lane.ship,
    line: [
      [-74.0449, 40.6059],
      [-74.0774, 40.6549],
      [-74.0987, 40.6473],
      [-74.117, 40.6457],
      [-74.13, 40.643],
    ],
  },
  {
    lane: Lane.sail,
    loop: true,
    line: [
      [-74.04, 40.675],
      [-74.03, 40.67],
      [-74.035, 40.66],
      [-74.048, 40.668],
    ],
  },
  {
    lane: Lane.sail,
    loop: true,
    line: [
      [-74.033, 40.691],
      [-74.027, 40.684],
      [-74.038, 40.68],
    ],
  },
  {
    lane: Lane.sail,
    loop: true,
    line: [
      [-74.022, 40.715],
      [-74.022, 40.735],
      [-74.019, 40.735],
      [-74.019, 40.715],
    ],
  },
  {
    lane: Lane.sail,
    loop: true,
    line: [
      [-74.055, 40.625],
      [-74.048, 40.615],
      [-74.06, 40.62],
    ],
  },
];

const HARBOUR: Waters = {
  routes: ROUTES.map((r) => ({ ...r, line: r.line.map(place) })),
  apart: 60,
};

/** Where boats may touch land. */
export const PIERS: readonly Point[] = [
  WHITEHALL,
  ST_GEORGE,
  ...ROUTES.filter((r) => r.lane === Lane.smallFerry).flatMap((r) => [r.line[0]!, r.line.at(-1)!]),
].map(place);

/** `line` moved `by` metres to the right of its direction. */
function beside(line: readonly Point[], by: number): Point[] {
  const way = (a: Point, b: Point): Point => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  return line.map((p, i) => {
    const [ax, az] = way(line[Math.max(i - 1, 0)]!, line[Math.max(i, 1)]!);
    const [bx, bz] = way(
      line[Math.min(i, line.length - 2)]!,
      line[Math.min(i + 1, line.length - 1)]!,
    );
    // Both legs stay `by` away at a bend, up to a sharp one.
    const scale = by / Math.max(1 + ax * bx + az * bz, 0.5);
    return [p[0] - (az + bz) * scale, p[1] + (ax + bx) * scale];
  });
}

/** The wake that runs under the boats of a lane: its own lane with the same places. */
const WAKE: Readonly<Record<number, number>> = {
  [Lane.ferry]: Lane.ferryWake,
  [Lane.smallFerry]: Lane.smallFerryWake,
  [Lane.tug]: Lane.tugWake,
  [Lane.ship]: Lane.shipWake,
};

export const boatRecords = (on = HARBOUR): Records => routed(on, (lane) => lane);
export const wakes = (on = HARBOUR): Records => routed(on, (lane) => WAKE[lane]);

function routed({ routes, apart }: Waters, as: (lane: number) => number | undefined): Records {
  const out = collector();
  for (const { lane, loop, line, apart: own = apart } of routes) {
    const id = as(lane);
    if (id === undefined) continue;
    const round = loop ? line : [...beside(line, own), ...beside(line.toReversed(), own)];
    let s = 0;
    for (let i = 0; i < round.length; i++) {
      const [ax, az] = round[i]!;
      const [bx, bz] = round[(i + 1) % round.length]!;
      out.lane(id, [ax, 0, az], [bx, 0, bz], s);
      s += Math.hypot(bx - ax, bz - az);
    }
  }
  return out.done();
}
