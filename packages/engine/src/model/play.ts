/** Plays clips on a model's nodes. Allocates only in `play`. */
import { compose, mat4 } from "../math";
import { type ModelClip, type ModelData, type ModelTrack, multiplyAt } from "./gltf";

export interface PlayOptions {
  /** Seconds until it has taken over from what plays now. Default 0.25. */
  fade?: number;
  /** Default true. Otherwise it stays in its last pose. */
  loop?: boolean;
  /** Default 1. Below 0 it runs backwards. */
  speed?: number;
  /** Seconds into the clip. Default 0; with a negative `speed` the end. */
  from?: number;
}
/** A clip that plays. Change `time` and `speed` as you like. */
export interface Playing {
  readonly clip: ModelClip;
  time: number;
  speed: number;
  loop: boolean;
  /** 0..1: how much of the pose is its. */
  readonly weight: number;
  /** Without `loop`: it has come to its end. */
  readonly over: boolean;
}
interface Run extends Playing {
  weight: number;
  over: boolean;
  /** The weight it goes to, and how fast. */
  goal: number;
  rate: number;
  /** Per track, where the last look into its times ended. */
  at: Int32Array;
}

const REST = 10;
/** Which of the three parts of a pose a number belongs to. */
const slot = (at: ModelTrack["at"]): number => (at === 0 ? 0 : at === 3 ? 1 : 2);
const taken = new Float32Array(4);

/** `track` at `time` into `out`; gives back where in the times that was. */
export function sample(track: ModelTrack, time: number, hint: number, out: Float32Array): number {
  const { times, values, kind } = track;
  const width = track.at === 3 ? 4 : 3;
  const last = times.length - 1;
  let i = Math.min(Math.max(hint, 0), last);
  while (i > 0 && times[i]! > time) i--;
  while (i < last && times[i + 1]! <= time) i++;
  const cubic = kind === "cubic";
  const row = cubic ? width * 3 : width;
  const a = i * row + (cubic ? width : 0);
  if (kind === "step" || i === last || time <= times[i]!) {
    for (let k = 0; k < width; k++) out[k] = values[a + k]!;
    return i;
  }
  const span = times[i + 1]! - times[i]!;
  const t = (time - times[i]!) / span;
  const b = a + row;
  if (cubic) {
    const t2 = t * t;
    const t3 = t2 * t;
    for (let k = 0; k < width; k++)
      out[k] =
        (2 * t3 - 3 * t2 + 1) * values[a + k]! +
        span * (t3 - 2 * t2 + t) * values[a + width + k]! +
        (3 * t2 - 2 * t3) * values[b + k]! +
        span * (t3 - t2) * values[b - width + k]!;
  } else if (width === 4) {
    let dot = 0;
    for (let k = 0; k < 4; k++) dot += values[a + k]! * values[b + k]!;
    const near = Math.min(Math.abs(dot), 1);
    let p = 1 - t;
    let q = t;
    if (near < 0.9995) {
      const angle = Math.acos(near);
      p = Math.sin(p * angle) / Math.sin(angle);
      q = Math.sin(q * angle) / Math.sin(angle);
    }
    if (dot < 0) q = -q;
    for (let k = 0; k < 4; k++) out[k] = p * values[a + k]! + q * values[b + k]!;
  } else for (let k = 0; k < 3; k++) out[k] = values[a + k]! * (1 - t) + values[b + k]! * t;
  if (width === 4) {
    const l = Math.hypot(out[0]!, out[1]!, out[2]!, out[3]!) || 1;
    for (let k = 0; k < 4; k++) out[k]! /= l;
  }
  return i;
}

export function createPlayer({ nodes, clips }: Pick<ModelData, "nodes" | "clips">) {
  const rest = new Float32Array(nodes.length * REST);
  nodes.forEach((n, i) => rest.set(n.rest, i * REST));
  const pose = rest.slice();
  const shares = new Float32Array(nodes.length * 3);
  const parents = Int32Array.from(nodes, (n) => n.parent);
  const worlds = new Float32Array(nodes.length * 16);
  const own = mat4();
  // Views once, so that no frame makes any.
  const views = nodes.map((_, i) => {
    const o = i * REST;
    return [
      pose.subarray(o, o + 3),
      pose.subarray(o + 3, o + 7),
      pose.subarray(o + 7, o + 10),
    ] as const;
  });
  const runs: Run[] = [];

  const mixIn = (run: Run): void => {
    const { tracks } = run.clip;
    for (let t = 0; t < tracks.length; t++) {
      const track = tracks[t]!;
      run.at[t] = sample(track, run.time, run.at[t]!, taken);
      const o = track.node * REST + track.at;
      const width = track.at === 3 ? 4 : 3;
      let w = run.weight;
      shares[track.node * 3 + slot(track.at)]! += w;
      if (width === 4) {
        // Two rotations that are the same may have opposite signs: the rest pose says which.
        let dot = 0;
        for (let k = 0; k < 4; k++) dot += taken[k]! * rest[o + k]!;
        if (dot < 0) w = -w;
      }
      for (let k = 0; k < width; k++) pose[o + k]! += taken[k]! * w;
    }
  };

  return {
    /** From each node to the model, 16 numbers each. */
    worlds,
    get playing(): readonly Playing[] {
      return runs;
    },
    play(name: string, { fade = 0.25, loop = true, speed = 1, from }: PlayOptions = {}): Playing {
      const clip = clips.find((c) => c.name === name);
      if (!clip)
        throw new RangeError(
          `no clip "${name}"; there are: ${clips.map((c) => c.name).join(", ") || "none"}`,
        );
      const rate = fade > 0 ? 1 / fade : Infinity;
      for (const run of runs) {
        run.goal = 0;
        run.rate = rate;
      }
      const run: Run = {
        clip,
        time: from ?? (speed < 0 ? clip.length : 0),
        speed,
        loop,
        weight: 0,
        goal: 1,
        rate,
        over: false,
        at: new Int32Array(clip.tracks.length),
      };
      runs.push(run);
      return run;
    },
    stop(fade = 0.25): void {
      for (const run of runs) {
        run.goal = 0;
        run.rate = fade > 0 ? 1 / fade : Infinity;
      }
    },
    /** Works out `worlds`. */
    update(dt: number): void {
      let sum = 0;
      for (let i = runs.length - 1; i >= 0; i--) {
        const run = runs[i]!;
        const step = run.rate === Infinity ? 1 : run.rate * dt;
        run.weight =
          run.goal > run.weight
            ? Math.min(run.goal, run.weight + step)
            : Math.max(run.goal, run.weight - step);
        if (run.weight === 0 && run.goal === 0) {
          runs.splice(i, 1);
          continue;
        }
        const { length } = run.clip;
        run.time += dt * run.speed;
        if (run.loop && length > 0) run.time -= Math.floor(run.time / length) * length;
        else {
          run.over = run.speed < 0 ? run.time <= 0 : run.time >= length;
          run.time = Math.min(Math.max(run.time, 0), length);
        }
        sum += run.weight;
      }
      if (sum > 0) {
        pose.fill(0);
        shares.fill(0);
        for (const run of runs) mixIn(run);
        const whole = Math.max(1, sum);
        for (let n = 0; n < nodes.length; n++) {
          const o = n * REST;
          for (let k = 0; k < REST; k++) {
            const share = shares[n * 3 + (k < 3 ? 0 : k < 7 ? 1 : 2)]!;
            pose[o + k] = (pose[o + k]! + (whole - share) * rest[o + k]!) / whole;
          }
          const l = Math.hypot(pose[o + 3]!, pose[o + 4]!, pose[o + 5]!, pose[o + 6]!) || 1;
          for (let k = 3; k < 7; k++) pose[o + k]! /= l;
        }
      } else pose.set(rest);
      for (let n = 0; n < nodes.length; n++) {
        const [t, q, s] = views[n]!;
        compose(own, 0, t, q, s);
        const parent = parents[n]!;
        if (parent < 0) worlds.set(own, n * 16);
        else multiplyAt(worlds, n * 16, worlds, parent * 16, own, 0);
      }
    },
  };
}
export type Player = ReturnType<typeof createPlayer>;
