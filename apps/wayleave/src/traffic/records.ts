/** From the numbers of the sim to records of the crowd: which lane a road's traffic keeps to, and where its lines run. */
import type { Rgb } from "@vektor/engine";
import { Form, LaidRoad, ROAD_WIDTHS, RoadKind, Traffic } from "@vektor/wayleave-wasm";
import {
  carLane,
  FILLS,
  gapAt,
  LANES,
  RIDES,
  rideLane,
  SPEEDS,
  step,
  Thing,
  walkLane,
  WALKS,
} from "./table";

/** `CROWD_BLOCK` of the engine, whose index a test cannot load. */
const BLOCK = 90;
const MARGIN = 12;
/** Metres over the ground, so that wheels stand on the road and not in it. */
export const OVER = 0.06;
/**
 * Cars on screen for one that the sim counts. At the hourly numbers of a real city streets look empty: 500 cars an hour
 * are one every 80 m, and quiet ones look dead. Full stays full, for a lane never has more than its places.
 */
const LIVELY = 1.6;

/** How much higher than the street a pavement is, as `decks.wgsl` draws it. */
export const KERB = 0.13;

/** Lanes of a kind of road: metres from the middle, inner ones first; where cars stand, people walk and ride. */
export interface Profile {
  lanes: readonly number[];
  park: number;
  walk: number;
  ride: number;
}
export const PROFILES: Readonly<Record<number, Profile>> = {
  [RoadKind.street]: { lanes: [1.5], park: 3.55, walk: 5.9, ride: 2.6 },
  [RoadKind.avenue]: { lanes: [1.8, 5], park: 7.45, walk: 9.9, ride: 6.6 },
  [RoadKind.highway]: { lanes: [2.6, 6.2], park: 0, walk: 0, ride: 0 },
  [RoadKind.lane]: { lanes: [1.4], park: 0, walk: 4.4, ride: 2.2 },
  [RoadKind.trees]: { lanes: [1.7], park: 5.05, walk: 7.4, ride: 3.2 },
  // The rails lie in the middle, 1.6 m to both sides.
  [RoadKind.boulevard]: { lanes: [5, 8], park: 10.95, walk: 13.4, ride: 9.6 },
  [RoadKind.oneWay]: { lanes: [0], park: 0, walk: 4.9, ride: 2.6 },
  [RoadKind.path]: { lanes: [], park: 0, walk: 0.9, ride: 0 },
  [RoadKind.railway]: { lanes: [], park: 0, walk: 0, ride: 0 },
  [RoadKind.tramStreet]: { lanes: [1.6], park: 4.55, walk: 6.9, ride: 3.1 },
  [RoadKind.ramp]: { lanes: [0], park: 0, walk: 0, ride: 0 },
};

/** The state of a road that its records follow from: steps of `table.ts`, along it and back. */
export interface State {
  speed: [number, number];
  fill: [number, number];
  lorries: [boolean, boolean];
  walk: number;
  ride: number;
}
export const EMPTY = (): State => ({
  speed: [-1, -1],
  fill: [-1, -1],
  lorries: [false, false],
  walk: -1,
  ride: -1,
});

/** Share of a day's walks and rides in an hour of each slice. */
const HOURLY = [0.08, 0.06, 0.08, 0.008] as const;

/** Like the cars, more than there are where only few are: by day a street with people has some in sight. */
function walkers(taken: number, night: boolean, before: number): number {
  if (night) return step(WALKS, Math.min(taken * LIVELY, 0.6), before);
  if (taken < 0.004) return 0;
  return Math.max(
    1,
    step(WALKS, Math.min(taken * LIVELY * (1 + 4 / (1 + 14 * taken)), 0.6), before),
  );
}

/** Which of `WALKS` for errands around the corner, which the sim does not count: by those who live and work in the chunk. */
export function strollers(people: number, slice: number): number {
  if (slice === 3) return people > 1200 ? 1 : 0;
  return people < 20 ? 0 : people < 350 ? 1 : people < 1500 ? 2 : 3;
}

/** Brings a road's state up to date for a slice of the day, `at` its words in the traffic table. True: it has changed. */
export function follow(
  state: State,
  kind: number,
  words: Uint32Array,
  floats: Float32Array,
  at: number,
  slice: number,
): boolean {
  const profile = PROFILES[kind] ?? PROFILES[0]!;
  const lanes = profile.lanes.length;
  let changed = false;
  for (const way of [0, 1] as const) {
    const flow = floats[at + Traffic.flowF + 4 * way + slice]! / lanes;
    const mps = ((words[at + Traffic.speeds + way]! >>> (8 * slice)) & 255) / 4;
    const speed = step(SPEEDS, mps, state.speed[way]);
    const mean = SPEEDS[speed]!;
    // Hardly anybody is not nobody: a car now and then.
    const taken = (gapAt(mean) * flow) / (3600 * mean);
    const share = !lanes || flow < 0.5 ? 0 : taken * LIVELY * (1 + 6 / (1 + 14 * taken));
    const fill = share === 0 ? 0 : Math.max(1, step(FILLS, Math.min(share, 1), state.fill[way]));
    const lorries =
      ((words[at + Traffic.shares]! >>> (8 * way)) & 255) > (state.lorries[way] ? 38 : 56);
    if (speed !== state.speed[way] || fill !== state.fill[way] || lorries !== state.lorries[way])
      changed = true;
    state.speed[way] = speed;
    state.fill[way] = fill;
    state.lorries[way] = lorries;
  }
  const places = (daily: number, gap: number, mps: number) =>
    (daily * HOURLY[slice]! * 0.5 * gap * 1.6) / (3600 * mps);
  const feet = floats[at + Traffic.footF]!;
  const walk =
    kind === RoadKind.path
      ? // The sim's walkers keep to streets; a path has its strollers all the same.
        slice === 3
        ? 0
        : 1
      : !profile.walk
        ? 0
        : walkers(places(feet, 3.1, 1.35), slice === 3, state.walk);
  const cycles = floats[at + Traffic.cyclesF]!;
  const ride = !profile.ride ? 0 : step(RIDES, Math.min(places(cycles, 9, 4.4), 0.42), state.ride);
  if (walk !== state.walk || ride !== state.ride) changed = true;
  state.walk = walk;
  state.ride = ride;
  return changed;
}

export interface Records {
  data: Float32Array<ArrayBuffer>;
  min: Rgb;
  max: Rgb;
}
export type V3 = readonly [number, number, number];

const edge = (from: number[], by: number) => from.map((v) => v + by) as unknown as Rgb;
/** Collects records and the box around them. */
export function collector() {
  const values: number[] = [];
  const metas: number[] = [];
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  const cover = (p: V3, reach = 0) => {
    for (let c = 0; c < 3; c++) {
      low[c] = Math.min(low[c]!, p[c]! - (c === 1 ? 0 : reach));
      high[c] = Math.max(high[c]!, p[c]! + (c === 1 ? 0 : reach));
    }
  };
  const push = (from: V3, s: number, to: V3, meta: number) => {
    values.push(...from, s, ...to, 0);
    metas.push(meta >>> 0);
  };
  return {
    get count() {
      return metas.length;
    },
    /** A straight piece of a lane, `s` metres along it at `from`: one record for each place. */
    lane(id: number, from: V3, to: V3, s: number) {
      const { gap, stop } = LANES[id]!;
      const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
      const places = Math.max(1, Math.ceil((length + (stop * BLOCK) / Math.PI) / gap));
      cover(from);
      cover(to);
      for (let place = 0; place < places; place++) push(from, s, to, place | (id << 16));
    },
    /** A thing that stands. */
    thing(id: number, at: V3, seed: number, heading: number, size = 1) {
      cover(at);
      push(at, seed, [heading, size, 0], (id << 16) | (1 << 24));
    },
    /** A thing that walks in a circle. */
    circle(id: number, at: V3, phase: number, radius: number, speed: number) {
      cover(at, radius);
      push(at, phase, [radius, speed, 0], (id << 16) | (2 << 24));
    },
    done(): Records {
      const data = new Float32Array(values);
      const bits = new Uint32Array(data.buffer);
      for (let i = 0; i < metas.length; i++) bits[i * 8 + 7] = metas[i]!;
      if (!metas.length) return { data, min: [0, 0, 0], max: [0, 0, 0] };
      return { data, min: edge(low, -MARGIN), max: edge(high, MARGIN) };
    },
  };
}
export type Collector = ReturnType<typeof collector>;

/** 0..1 from a place, the same every time. */
export function hash(x: number, z: number, salt: number): number {
  let h =
    Math.imul(Math.round(x * 8) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 8) | 0, 0x165667b1);
  h = Math.imul(h ^ salt ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 8) / 0x1000000;
}

/** A road as a line of places with the way ahead there, in the middle of it. */
export interface Spine {
  kind: number;
  length: number;
  /** A bridge or a tunnel, whose points know how high they lie. */
  built: boolean;
  points: readonly { x: number; z: number; dx: number; dz: number; y: number }[];
}
/** From `LaidRoad`. The points lie as close as the bend and the land ask for. */
export function spineOf(
  words: Uint32Array,
  floats: Float32Array,
  at: number,
  height: (x: number, z: number) => number,
): Spine {
  const c = floats.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
  const h = floats.subarray(at + LaidRoad.heightsF, at + LaidRoad.heightsF + 3);
  const length = floats[at + LaidRoad.lengthF]!;
  const look = words[at + LaidRoad.look]!;
  const built = ((look >> 8) & 0xff) !== Form.ground;
  const place = (t: number) => {
    const s = 1 - t;
    const [ux, uz] = [
      s * (c[2]! - c[0]!) + t * (c[4]! - c[2]!),
      s * (c[3]! - c[1]!) + t * (c[5]! - c[3]!),
    ];
    const l = Math.hypot(ux, uz) || 1;
    const mix = (a: number, b: number, e: number) => s * s * a + 2 * s * t * b + t * t * e;
    const [x, z] = [mix(c[0]!, c[2]!, c[4]!), mix(c[1]!, c[3]!, c[5]!)];
    return {
      x,
      z,
      y: built ? mix(h[0]!, h[1]!, h[2]!) : height(x, z),
      dx: ux / l,
      dz: uz / l,
    };
  };
  const [a, m, b] = [place(0), place(0.5), place(1)];
  const bend = Math.acos(Math.min(Math.max(a.dx * b.dx + a.dz * b.dz, -1), 1));
  let rough = 0;
  for (let i = 1; i < 8; i++) {
    const p = place(i / 8);
    rough = Math.max(rough, Math.abs(p.y - (a.y + ((b.y - a.y) * i) / 8)));
  }
  const parts = Math.max(1, Math.ceil(bend / 0.09), rough > 0.12 ? Math.ceil(length / 16) : 1);
  const n = Math.min(parts, 32);
  const points = Array.from({ length: n + 1 }, (_, i) =>
    i === 0 ? a : i === n ? b : i * 2 === n ? m : place(i / n),
  );
  return { kind: look & 0xff, length, built, points };
}

/** Everything that drives, rides, walks and stands along a road. `busy` 0..1: how much of its kerb is taken by parked cars. `cars`: also those that drive. `about`: at least this step of walkers. */
export function roadRecords(
  out: Collector,
  road: Spine,
  state: State,
  busy: number,
  height: (x: number, z: number) => number,
  cars = true,
  about = 0,
): void {
  const { lanes, park, walk: pavement, ride } = PROFILES[road.kind] ?? PROFILES[0]!;
  // A bridge has no pavement: they keep to its edge.
  const walk = road.built ? (ROAD_WIDTHS[road.kind] ?? 9) / 2 - 0.9 : pavement;
  const feet = pavement ? Math.max(state.walk, about) : state.walk;
  const apart = road.built ? 0.3 : 0.5;
  const kerb = road.built || road.kind === RoadKind.path ? 0 : KERB;
  const line = (id: number, offset: number, back: boolean, salt: number, up = 0) => {
    const points = back ? road.points.toReversed() : road.points;
    const side = back ? -1 : 1;
    const at = (p: (typeof points)[number]): V3 => {
      const [x, z] = [p.x - p.dz * offset, p.z + p.dx * offset];
      return [x, (road.built ? p.y : height(x, z)) + OVER + up, z];
    };
    let s: number | undefined;
    for (let i = 1; i < points.length; i++) {
      const [from, to] = [at(points[i - 1]!), at(points[i]!)];
      const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
      if (length < 0.01) continue;
      const d = points[0]!;
      // Roads that go straight on share the count of metres, so nobody vanishes between them.
      s ??= (d.x * d.dx + d.z * d.dz) * side + salt;
      out.lane(id, from, to, s);
      s += length;
    }
  };
  for (const way of [0, 1] as const) {
    const side = way ? -1 : 1;
    lanes.forEach((offset, i) => {
      if (cars && state.fill[way] > 0 && (offset || !way))
        line(
          carLane(state.speed[way], state.fill[way], state.lorries[way]),
          offset * side,
          way === 1,
          37 * i,
        );
    });
    if (state.ride > 0) line(rideLane(state.ride), ride * side, way === 1, 11);
    // People walk both ways on both pavements.
    if (feet > 0) {
      line(walkLane(feet), (walk - apart) * side, way === 1, 5, kerb);
      line(walkLane(feet), (walk + apart) * side, way === 0, 23, kerb);
    }
  }
  if (park && busy > 0 && !road.built) parkedCars(out, road, park, busy, height);
}

const PARKED = [Thing.parkedHatch, Thing.parkedEstate, Thing.parkedSuv, Thing.parkedVan];
/** One of the parked cars, small ones more often. `seed` 0..1. */
export const parkedKind = (seed: number): number =>
  PARKED[Math.floor(seed ** 1.3 * PARKED.length)]!;
function parkedCars(
  out: Collector,
  road: Spine,
  offset: number,
  busy: number,
  height: (x: number, z: number) => number,
): void {
  const { points, length } = road;
  // Clear of the crossings at both ends.
  for (let along = 17; along < length - 14; along += 6.1) {
    const u = (along / length) * (points.length - 1);
    const i = Math.min(Math.floor(u), points.length - 2);
    const [a, b] = [points[i]!, points[i + 1]!];
    const t = u - i;
    const [mx, mz] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [dx, dz] = [(b.x - a.x) / l, (b.z - a.z) / l];
    for (const side of [1, -1]) {
      const [x, z] = [mx - dz * offset * side, mz + dx * offset * side];
      if (hash(x, z, 1) >= busy) continue;
      const kind = parkedKind(hash(x, z, 3));
      const crooked = (hash(x, z, 4) - 0.5) * 0.05;
      out.thing(
        kind,
        [x, height(x, z) + OVER, z],
        hash(x, z, 2),
        Math.atan2(dz * side, dx * side) + crooked,
      );
    }
  }
}
