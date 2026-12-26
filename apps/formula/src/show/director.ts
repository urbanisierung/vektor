/**
 * Who is filmed, from where, and when it is cut: towards the fight that matters, never while something happens, never through a
 * stand. Knows only the sim's numbers, so the same race gives the same programme, live and from the tape.
 */
import {
  Car,
  CAR_STRIDE,
  CARS,
  has,
  Phase,
  Pit,
  pitOf,
  placeOf,
  Status,
  Word,
} from "@vektor/formula-wasm";
import type { Air } from "./air";
import { createAim, createOperator } from "./operator";
import { after, type Lineups, type Take } from "./spots";
import { createShot, type Shot } from "./types";

export type Kind = "track" | "heli" | "pod" | "nose" | "cockpit" | "rear";
/** `all`: what a broadcast has; else only that. */
export type Only = "all" | "track" | "heli";

export interface Director {
  readonly shot: Shot;
  /** `pod`, `nose`, `cockpit` and `rear` (from the pod, backwards) are cameras on `car`, which feel/ moves; the others are in `shot`. */
  readonly kind: Kind;
  /** The car in the middle, and who it fights with or -1. */
  readonly car: number;
  readonly other: number;
  /** This frame shows another place. */
  readonly cut: boolean;
  /** Seconds since the last cut. */
  readonly since: number;
  /** For tests: whether something happened in the picture that one must not cut away from. */
  readonly busy: boolean;
  /** Something happened to a car: a hit, a pass. `strength` 0..1. */
  tell(car: number, strength: number): void;
  /** Begins anew, as after a jump on the tape. `car` -1: the director chooses. */
  reset(): void;
  update(
    dt: number,
    floats: Float32Array<ArrayBuffer>,
    words: Uint32Array<ArrayBuffer>,
    want: { car: number; only: Only; calm: boolean },
  ): void;
}

export interface DirectorDeps {
  length: number;
  air: Air;
  lineups: Lineups;
  /** Width of the picture divided by its height. */
  aspect(): number;
}

/** Seconds. */
const LEAST = 2.6;
const MOST = 11;
/** Even in the longest fight, if the camera still sees it. */
const PATIENCE = 18;
/** Two cars side by side: metres along, and at least so far apart across. */
const [ALONG, ASIDE] = [6.5, 0.9];
/** The helicopter's camera beside and over its car. */
const HELI = { beside: 74, high: 38 } as const;

const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;

export function createDirector({ length, air, lineups, aspect }: DirectorDeps): Director {
  const shot = createShot();
  const hands = createOperator(shot);
  const aim = createAim();
  /** News that fade, time that somebody was on, gaps a moment ago. */
  const news = new Float64Array(CARS);
  const shown = new Float64Array(CARS);
  const gaps = new Float64Array(CARS).fill(9);
  const heli = { at: new Float64Array(3), speed: new Float64Array(3), way: new Float64Array(2) };

  let kind: Kind = "track";
  let take: Take | null = null;
  let car = -1;
  let other = -1;
  let since = 0;
  let cut = false;
  let busy = false;
  let blocked = 0;
  let shots = 0;
  let lasts = MOST;
  let floats = new Float32Array(0);
  let words = new Uint32Array(0);

  const f = (c: number, k: number): number => floats[c * CAR_STRIDE + k]!;
  const status = (c: number): number => words[Word.status + c]!;
  const place = (c: number): number => placeOf(words[Word.cars + c]!);
  const there = (c: number): boolean => c < words[Word.count]! && !has(status(c), Status.gone);
  const lane = (c: number): boolean => pitOf(status(c)) >= Pit.in;
  /** Metres that `b` is ahead of `a` along the road, negative behind. */
  const lead = (a: number, b: number): number => {
    const d = after(f(b, Car.s), f(a, Car.s), length);
    return d > length / 2 ? d - length : d;
  };
  const speed = (c: number): number => Math.abs(f(c, Car.speed));
  /** Seconds to the next car on the road ahead of it in the order; 99 without one. */
  const gapOf = (c: number): number => {
    const p = place(c);
    if (p === 0) return 99;
    const next = words[Word.order + p - 1]!;
    if (!there(next) || lane(next) || lane(c) || has(status(next), Status.out)) return 99;
    const metres = lead(c, next);
    return metres < -15 || metres > 400 ? 99 : Math.max(0, metres) / Math.max(15, speed(c));
  };

  const worth = (c: number): number => {
    if (!there(c)) return -9;
    const p = place(c);
    const weight = 1 / (1 + 0.1 * p);
    if (has(status(c), Status.out)) return news[c]! * 1.2 - 0.6;
    const gap = gapOf(c);
    const closing = clamp((gaps[c]! - gap) * 1.5, 0, 0.5);
    let sum = weight * (0.3 + 1.6 * clamp(1 - gap / 1.4, 0, 1) + (gap < 3 ? closing : 0));
    if (lane(c)) sum = weight * 0.75;
    if (has(status(c), Status.done)) sum *= 0.3;
    return sum + news[c]! - 0.05 * shown[c]! + (c === car ? 0.2 : 0);
  };
  const choose = (): number => {
    let best = words[Word.order]!;
    let most = -Infinity;
    for (let c = 0; c < words[Word.count]!; c++) {
      const w = worth(c);
      if (w > most) {
        most = w;
        best = c;
      }
    }
    return best;
  };
  /** Who else belongs into the picture. */
  const partner = (c: number): number => {
    const p = place(c);
    let best = -1;
    let least = 45;
    for (const q of [p - 1, p + 1]) {
      const it = q < 0 || q >= words[Word.count]! ? -1 : words[Word.order + q]!;
      if (it < 0 || !there(it) || lane(it) !== lane(c)) continue;
      const away = Math.abs(lead(c, it));
      if (away < least) {
        least = away;
        best = it;
      }
    }
    return best;
  };
  const happens = (): boolean => {
    if (news[car]! > 0.75) return true;
    if (pitOf(status(car)) === Pit.standing) return true;
    if (lane(car) || speed(car) < 15) return false;
    for (let c = 0; c < words[Word.count]!; c++) {
      if (c === car || !there(c) || lane(c)) continue;
      if (Math.abs(lead(car, c)) < ALONG && Math.abs(f(c, Car.d) - f(car, Car.d)) > ASIDE)
        return true;
    }
    return false;
  };

  const target = (): void => {
    const [x, y, z] = [f(car, 0), f(car, 1), f(car, 2)];
    const [vx, vy, vz] = [f(car, Car.vel), f(car, Car.vel + 1), f(car, Car.vel + 2)];
    const go = Math.hypot(vx, vz);
    aim.x = x;
    aim.y = y + 0.25;
    aim.z = z;
    aim.vx = vx;
    aim.vy = vy;
    aim.vz = vz;
    aim.wide = kind === "heli" ? 46 : 13;
    if (other >= 0) {
      const share = 0.5;
      const [ox, oy, oz] = [f(other, 0), f(other, 1), f(other, 2)];
      const apart = Math.hypot(ox - x, oz - z);
      if (apart < 60) {
        // A little of the partner, less the farther it is.
        const t = share * clamp(1.8 - apart / 33, 0, 1);
        aim.x += (ox - x) * t;
        aim.y += (oy - y) * t;
        aim.z += (oz - z) * t;
        aim.vx += (f(other, Car.vel) - vx) * t;
        aim.vz += (f(other, Car.vel + 2) - vz) * t;
        // From the air they may stand one above the other in the picture.
        const room = (kind === "heli" ? 2 : 1.35) * apart + 9;
        aim.wide = Math.max(aim.wide, Math.min(kind === "heli" ? 85 : 50, room));
      }
    } else if (go > 5) {
      // Room before the nose.
      aim.x += (vx / go) * 1.6;
      aim.z += (vz / go) * 1.6;
    }
  };

  const covers = (it: Take, s: number, more: number): boolean => {
    const at = after(s, it.sees[0], length);
    return at + more <= it.sees[1] - it.sees[0];
  };
  const inside = (it: Take, s: number): boolean => after(s, it.from, length) < it.to - it.from;
  /** The camera beside the road that has this car now and for a while. */
  const findTake = (c: number): Take | null => {
    const s = f(c, Car.s);
    const ahead = Math.max(12, speed(c) * LEAST);
    const own = shots % lineups.takes.length;
    let best: Take | null = null;
    let most = -Infinity;
    for (let l = 0; l < lineups.takes.length; l++)
      for (const it of lineups.takes[l]!) {
        if (!covers(it, s, ahead)) continue;
        const { camera } = it;
        if (take && camera === take.camera && kind === "track") continue;
        const far = Math.hypot(camera.x - f(c, 0), camera.z - f(c, 2));
        const left = it.sees[1] - it.sees[0] - after(s, it.sees[0], length);
        const mark =
          (l === own ? 0.5 : 0) +
          (inside(it, s) ? 0.6 : 0) +
          (camera.tower ? 0.3 : 0) +
          Math.min(1.2, left / Math.max(20, speed(c)) / 5) -
          far / 260 +
          (take && take.camera.side !== camera.side ? -0.35 : 0);
        if (
          mark > most &&
          air.clear(camera.x, camera.y, camera.z, f(c, 0), f(c, 1) + 0.4, f(c, 2), 4)
        ) {
          most = mark;
          best = it;
        }
      }
    return best;
  };

  const heliGoal = (k: number): number => {
    const [x, z] = [aim.x, aim.z];
    if (k === 1) return Math.max(aim.y, air.top(heli.at[0]!, heli.at[2]!) - 8) + HELI.high;
    return k === 0 ? x + heli.way[0]! * HELI.beside : z + heli.way[1]! * HELI.beside;
  };
  /** To the side from where it sees the car now and where it goes; best from outside: the other helicopter flies inside. */
  const pickSide = (): void => {
    const [x, y, z] = [aim.x, aim.y, aim.z];
    const out = Math.atan2(z, x);
    let most = -Infinity;
    for (let k = 0; k < 8; k++) {
      const angle = out + (((k + 1) >> 1) * (k % 2 ? 1 : -1) * Math.PI) / 4;
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      let mark = -0.12 * k;
      for (const t of [0, 1.5, 3]) {
        const [px, pz] = [x + aim.vx * t, z + aim.vz * t];
        const [ex, ez] = [px + dx * HELI.beside, pz + dz * HELI.beside];
        if (air.clear(ex, y + HELI.high, ez, px, y + aim.vy * t + 0.5, pz)) mark += 1.5 - t * 0.2;
      }
      if (mark <= most) continue;
      most = mark;
      heli.way.set([dx, dz]);
    }
  };
  const fly = (dt: number): void => {
    for (let k = 0; k < 3; k++) {
      const goal = heliGoal(k);
      const way = k === 0 ? aim.vx : k === 2 ? aim.vz : 0;
      const pull = 1.1 * (goal - heli.at[k]!) + 2.1 * (way * 0.96 - heli.speed[k]!);
      heli.speed[k] = heli.speed[k]! + clamp(pull, -22, 22) * dt;
      heli.at[k] = heli.at[k]! + heli.speed[k]! * dt;
      shot.eye[k] = heli.at[k]!;
    }
  };

  const begin = (next: Kind, c: number, it: Take | null, seconds: number): void => {
    kind = next;
    car = c;
    take = it;
    other = partner(c);
    lasts = seconds;
    since = blocked = 0;
    cut = true;
    shots++;
    target();
    if (kind === "track" && it) shot.eye.set([it.camera.x, it.camera.y, it.camera.z]);
    if (kind === "heli") {
      pickSide();
      heli.at.set([aim.x, aim.y, aim.z]);
      for (const k of [0, 2, 1]) heli.at[k] = heliGoal(k);
      heli.speed.set([aim.vx, 0, aim.vz]);
      shot.eye.set(heli.at);
    }
    hands.begin(aim, aspect());
  };

  const next = (want: number, only: Only): void => {
    let c = want >= 0 ? want : choose();
    if (only === "all" && lane(c) === false) {
      const early = words[Word.phase] === Phase.race && words[Word.since]! < 60 * 9;
      const gap = gapOf(c);
      const turn = shots % 4;
      if (early && kind !== "heli") return begin("heli", c, null, 8);
      if (want < 0 && turn === 3 && gap > 0.12 && gap < 0.75 && kind === "track") {
        const ahead = words[Word.order + place(c) - 1]!;
        return shots % 8 === 3 ? begin("pod", c, null, 5.5) : begin("rear", ahead, null, 5);
      }
      if (turn === 1 && shots > 1 && kind === "track" && crowded(c))
        return begin("heli", c, null, 7);
    }
    if (only !== "heli") {
      let it = findTake(c);
      if (!it && want < 0) {
        // Its neighbours in the order are as good.
        for (const q of [place(c) - 1, place(c) + 1]) {
          if (it || q < 0 || q >= words[Word.count]!) continue;
          const near = words[Word.order + q]!;
          if (!there(near)) continue;
          it = findTake(near);
          if (it) c = near;
        }
      }
      if (it) return begin("track", c, it, MOST);
    }
    if (kind === "heli" && car === c && since > 0) {
      // Nothing else sees it: it stays on.
      lasts = since + 3;
      return;
    }
    begin("heli", c, null, only === "heli" ? 1e9 : 5);
  };
  /** Four cars or more within 90 m. */
  const crowded = (c: number): boolean => {
    let n = 0;
    for (let k = 0; k < words[Word.count]!; k++)
      if (there(k) && !lane(k) && Math.abs(lead(c, k)) < 45) n++;
    return n >= 4;
  };

  return {
    shot,
    get kind() {
      return kind;
    },
    get car() {
      return car;
    },
    get other() {
      return other;
    },
    get cut() {
      return cut;
    },
    get since() {
      return since;
    },
    get busy() {
      return busy;
    },
    tell(c, strength) {
      news[c] = Math.min(1.6, news[c]! + strength);
    },
    reset() {
      car = other = -1;
      take = null;
      news.fill(0);
      shown.fill(0);
      gaps.fill(9);
    },
    update(dt, nowFloats, nowWords, want) {
      floats = nowFloats;
      words = nowWords;
      cut = false;
      for (let c = 0; c < CARS; c++) {
        news[c] = news[c]! * Math.exp(-dt / 3.2);
        shown[c] = Math.max(0, shown[c]! + (c === car ? dt : -dt * 0.35));
        if (c < words[Word.count]!)
          gaps[c] = gaps[c]! + (Math.min(9, gapOf(c)) - gaps[c]!) * (1 - Math.exp(-dt / 3));
      }
      if (car < 0 || !there(car) || (want.car >= 0 && want.car !== car)) {
        busy = false;
        next(want.car, want.only);
        return;
      }
      since += dt;
      const started = words[Word.phase] === Phase.race && words[Word.since]! < 60 * 12;
      busy = !started && happens();

      let sees = true;
      let over = since > lasts;
      if (kind === "track" && take) {
        const s = f(car, Car.s);
        sees = covers(take, s, speed(car) * 0.2);
        // Somebody that goes on slowly is not left alone for it.
        over ||= !inside(take, s) && after(s, take.to, length) < length / 2;
      }
      if (kind === "track" || kind === "heli") {
        const [ex, ey, ez] = [shot.eye[0]!, shot.eye[1]!, shot.eye[2]!];
        const seen = air.clear(ex, ey, ez, f(car, 0), f(car, 1) + 0.5, f(car, 2), 4);
        blocked = seen ? Math.max(0, blocked - dt) : blocked + dt;
        if (blocked > 0.3) sees = false;
      }
      if (want.only === "track" && kind !== "track" && since > 1.5) over = true;
      if (want.only === "heli" && kind !== "heli") sees = false;
      if (want.only !== "all" && kind !== "track" && kind !== "heli") sees = false;
      // Elsewhere something has just happened.
      let loud = false;
      if (want.car < 0 && !busy && since > LEAST)
        for (let c = 0; c < words[Word.count]!; c++)
          loud ||= c !== car && news[c]! > 0.9 && there(c);
      if (
        !sees ||
        (since > LEAST && !busy && (over || loud)) ||
        since > lasts + PATIENCE - MOST + 4
      )
        next(want.car, want.only);
      if (cut) return;
      const before = other;
      const wish = partner(car);
      // Who comes into the picture for a moment does not pull the camera about.
      if (wish !== before && (before < 0 || Math.abs(lead(car, before)) > 45 || !there(before)))
        other = wish;
      target();
      if (kind === "heli") fly(dt);
      if (kind === "track" || kind === "heli") hands.follow(aim, aspect(), dt, want.calm);
    },
  };
}
