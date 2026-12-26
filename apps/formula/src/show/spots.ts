/**
 * Where the television stands: on the venue's towers and beside the road, each camera with the stretch that it really sees. A line-up
 * hands the cars from one to the next all around the lap; there are a few, so that no two laps look the same.
 */
import type { Road } from "@vektor/formula-wasm";
import type { Ground } from "../part";
import type { Circuit } from "../circuits";
import { heightAt } from "../venue/ground";
import { behindWall, outOf, sign, type Venue, wrap } from "../venue/plan";
import type { Air } from "./air";

export interface Spotter {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Where along the road it stands, and on which side: -1 left. */
  readonly s: number;
  readonly side: 1 | -1;
  readonly tower: boolean;
}
/** One camera's part of the lap, metres along the road; `to` may be over the start line. */
export interface Take {
  readonly camera: Spotter;
  readonly from: number;
  readonly to: number;
  /** As far as it sees at all. */
  readonly sees: readonly [number, number];
}

const NODE = 10;
/** Metres along the road that a camera is tested for to either side, and as far as it may be from a car. */
const LOOKS = 340;
const [NEAREST, FARTHEST] = [6.5, 300];
/** Across the road where cars are: all three must be seen. */
const ACROSS = [-4, 0, 4] as const;
/** Seconds of a take. */
const [SHORT, RIGHT, LONG] = [2.8, 5.5, 9];
const LINEUPS = 3;

interface Seen {
  camera: Spotter;
  /** Nodes, may be negative or beyond the lap. */
  from: number;
  to: number;
}

type Places = Pick<Circuit, "venue" | "barriers">;
const fenced = (barriers: Circuit["barriers"], s: number, side: "left" | "right"): boolean =>
  barriers[side].base.some(
    ({ from, to, kind }) =>
      kind === "concrete" &&
      (from < to ? s >= from - 6 && s <= to + 6 : s >= from - 6 || s <= to + 6),
  );
function candidates(road: Road, ground: Ground, { venue, barriers }: Places, air: Air): Spotter[] {
  const out: Spotter[] = [];
  for (const { model, s, side, behind, turn } of venue.things) {
    if (model !== "camera-tower") continue;
    const spot = behindWall(road, s, side, behind, turn);
    // Well before the platform: on it stand its rail and the camera that people see.
    const [x, z] = outOf(spot, 0, -1.2);
    out.push({ x, y: heightAt(ground, spot.x, spot.z) + 6.6, z, s, side: sign(side), tower: true });
  }
  for (let s = 0; s < road.length; s += 24)
    for (const side of ["left", "right"] as const)
      for (const [behind, up] of [
        [1.6, 2.5],
        [3, 4.5],
        [9, 7],
        [22, 12],
      ] as const) {
        const { x, y, z } = behindWall(road, s, side, behind);
        // Near the concrete wall it stands on a scaffold, to look over the fence.
        const lift =
          behind < 5 && fenced(barriers, s, side) ? Math.max(up, 3.8 + 0.4 * behind) : up;
        const eye = Math.max(y + lift, heightAt(ground, x, z) + (behind > 5 ? up : 2));
        let free = true;
        for (const [dx, dz] of [
          [0, 0],
          [2.4, 0],
          [-2.4, 0],
          [0, 2.4],
          [0, -2.4],
        ] as const)
          free &&= air.top(x + dx, z + dz) < eye - 0.6;
        if (free) out.push({ x, y: eye, z, s, side: sign(side), tower: false });
      }
  return out;
}

export interface Lineups {
  /** Each covers the lap from its first take's `from` on; what no camera sees is left out. */
  readonly takes: readonly (readonly Take[])[];
  /** Share of the lap that the first one covers. */
  readonly covers: number;
}

/** All at once: `lineUpSteps` in slices, for a page that is drawing meanwhile. */
export function lineUp(road: Road, ground: Ground, places: Places, air: Air): Lineups {
  const steps = lineUpSteps(road, ground, places, air);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
export function* lineUpSteps(
  road: Road,
  ground: Ground,
  places: Places,
  air: Air,
): Generator<undefined, Lineups, undefined> {
  const count = Math.floor(road.length / NODE);
  const node = road.length / count;
  const ask: number[] = [];
  for (let i = 0; i < count; i++) for (const d of ACROSS) ask.push(i * node, d);
  const at = road.at(ask).slice();
  const speeds = road.ideal(Array.from({ length: count }, (_, i) => i * node)).slice();
  /** Seconds from the first node to this one, over one and a half laps. */
  const clock = [0];
  for (let i = 0; i < count * 1.5; i++)
    clock.push(clock[i]! + node / Math.max(8, speeds[(i % count) * 2 + 1]!));

  const seen: Seen[] = [];
  const reach = Math.ceil(LOOKS / node);
  for (const camera of candidates(road, ground, places, air)) {
    yield;
    const middle = Math.round(camera.s / node);
    let from = Number.NaN;
    for (let i = middle - reach; i <= middle + reach + 1; i++) {
      const o = (((i % count) + count) % count) * ACROSS.length * 8;
      let good = i <= middle + reach;
      for (let k = 0; good && k < ACROSS.length; k++) {
        const [x, y, z] = [at[o + k * 8]!, at[o + k * 8 + 1]! + 0.5, at[o + k * 8 + 2]!];
        const far = Math.hypot(x - camera.x, z - camera.z);
        good =
          far > (k === 1 ? NEAREST : 3) &&
          far < FARTHEST &&
          air.clear(camera.x, camera.y, camera.z, x, y, z, camera.tower ? 4 : 1.5);
      }
      if (good && Number.isNaN(from)) from = i;
      if (!good && !Number.isNaN(from)) {
        if (i - 1 - from >= 9) seen.push({ camera, from: from + 1, to: i - 2 });
        from = Number.NaN;
      }
    }
  }

  // The cut from one lap to the next lies on a straight.
  const start = Math.round(250 / node);
  const used = new Map<Spotter, number>();
  const takes: Take[][] = [];
  let covers = 0;
  for (let l = 0; l < LINEUPS; l++) {
    yield;
    const { list, share } = best(seen, used, clock, count, node, start);
    if (l === 0) covers = share;
    for (const { camera } of list) used.set(camera, (used.get(camera) ?? 0) + 1);
    takes.push(list);
  }
  return { takes, covers };
}

/** The cheapest way around the lap: long enough takes, cars that come and go, few changes of side. */
function best(
  seen: readonly Seen[],
  used: ReadonlyMap<Spotter, number>,
  clock: readonly number[],
  count: number,
  node: number,
  start: number,
): { list: Take[]; share: number } {
  const last = start + count;
  /** By node and side of the last camera. */
  const cost = new Float64Array((last + 1) * 2).fill(Infinity);
  const came = new Int32Array((last + 1) * 2).fill(-1);
  const by: (Seen | null)[] = Array.from({ length: (last + 1) * 2 }, () => null);
  cost[start * 2] = cost[start * 2 + 1] = 0;
  const from: { it: Seen; a: number; b: number }[][] = Array.from({ length: last + 1 }, () => []);
  for (const it of seen)
    for (const lap of [0, count]) {
      const [a, b] = [Math.max(start, it.from + lap), Math.min(last, it.to + lap)];
      for (let n = a; n < b; n++) from[n]!.push({ it, a: it.from + lap, b });
    }
  for (let n = start; n < last; n++)
    for (const side of [0, 1]) {
      const now = cost[n * 2 + side]!;
      if (now === Infinity) continue;
      // Nobody sees this piece: another kind of picture takes over.
      const gap = (n + 1) * 2 + side;
      if (now + 1.5 < cost[gap]!) {
        cost[gap] = now + 1.5;
        came[gap] = n * 2 + side;
        by[gap] = null;
      }
      for (const { it, b } of from[n]!) {
        const { camera } = it;
        const own = camera.side > 0 ? 1 : 0;
        const stands = camera.s / node + (camera.s / node < it.from - 40 ? count : 0);
        const fixed =
          0.7 +
          (own === side ? 0 : 0.5) +
          (camera.tower ? -0.5 : 0) +
          1.3 * (used.get(camera) ?? 0);
        for (let to = n + 8; to <= b; to++) {
          const time = clock[to]! - clock[n]!;
          if (time < SHORT) continue;
          if (time > LONG) break;
          const place = ((((stands - n) % count) + count) % count) / (to - n);
          const price =
            now +
            fixed +
            0.12 * (time - RIGHT) ** 2 +
            1.4 * Math.min(2, Math.abs((place > 3 ? 0 : place) - 0.6));
          const o = to * 2 + own;
          if (price >= cost[o]!) continue;
          cost[o] = price;
          came[o] = n * 2 + side;
          by[o] = it;
        }
      }
    }
  const list: Take[] = [];
  let o = cost[last * 2]! < cost[last * 2 + 1]! ? last * 2 : last * 2 + 1;
  let covered = 0;
  while (came[o]! >= 0) {
    const [a, b] = [came[o]! >> 1, o >> 1];
    const it = by[o];
    if (it) {
      covered += b - a;
      const turn = Math.floor(a / count);
      const lap = a * node >= it.from * node && a <= it.to ? 0 : count;
      list.push({
        camera: it.camera,
        from: (a - turn * count) * node,
        to: (b - turn * count) * node,
        sees: [(it.from + lap - turn * count) * node, (it.to + lap - turn * count) * node],
      });
    }
    o = came[o]!;
  }
  return { list: list.toReversed(), share: covered / count };
}

/** Metres from `from` on to `s`, along the road of that length. */
export const after = (s: number, from: number, length: number): number => wrap(s - from, length);
