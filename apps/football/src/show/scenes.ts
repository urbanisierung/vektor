/** Everything staged around a match, cut like television. Any moment of a scene can be shown on its own. */
import { About, Act, Body, Flag, Match } from "@vektor/football-wasm";
import { type Places, StageAct } from "../part";
import {
  acting,
  ball,
  corner,
  cornerEnd,
  createPlan,
  hide,
  NEVER,
  PEOPLE,
  place,
  type Plan,
  stopAt,
  stopRate,
  word,
} from "./actors";
import { look, people, person, type Shot, sharpen, yawTo } from "./shot";

export type SceneName =
  | "arrival"
  | "walkout"
  | "lineup"
  | "toss"
  | "halftime"
  | "fulltime"
  | "cup"
  | "menu";

/** What a scene wants of `createProps`. */
export interface SceneProps {
  /** 0 none. */
  cup: number;
  /** Where the hands hold it. */
  readonly cupAt: Float32Array;
  /** 0 none; `winner` colours its light. */
  podium: number;
  winner: 0 | 1;
  /** 0..1 of the pieces, falling since `from` seconds into the scene. */
  confetti: number;
  from: number;
  readonly coin: { shown: number; readonly at: Float32Array; spin: number };
}

export interface Scene {
  /** Infinity for the menu. */
  readonly seconds: number;
  /**
   * `t` seconds in; `live` is the match as it stands, `floats` and `words` a copy of it to change.
   * True if the picture cut since `t - dt`.
   */
  play(
    t: number,
    dt: number,
    floats: Float32Array,
    words: Uint32Array,
    live: Float32Array,
    shot: Shot,
  ): boolean;
  readonly props: SceneProps;
}

export interface SceneContext {
  places: Places;
  winner: 0 | 1 | -1;
  captains: readonly [number, number];
  /** How many people there are. */
  count: number;
  calm: boolean;
}

const SECONDS: Readonly<Record<SceneName, number>> = {
  arrival: 7,
  walkout: 11,
  lineup: 9,
  toss: 5,
  halftime: 6,
  fulltime: 9,
  cup: 16,
  menu: Number.POSITIVE_INFINITY,
};
/** When each shot begins. */
const CUTS: Readonly<Record<SceneName, readonly number[]>> = {
  arrival: [0, 4.2],
  walkout: [0, 3.5, 7],
  lineup: [0, 5.5],
  toss: [0, 2.5],
  halftime: [0, 3],
  fulltime: [0, 3.2, 6],
  cup: [0, 4, 8.5, 12],
  menu: [0],
};

/** Where the two teams and the officials stand in one line. */
export const LINE_Z = -10;
const OFFICIAL_X = [0, -1.1, 1.1] as const;
const SPOT = 2.6;
const GAP = 0.82;
/** The podium's middle in z, and the height of its two steps. */
export const PODIUM = { z: -12, low: 0.3, high: 0.6 } as const;
const PACE = 1.7;

export function createScene(name: SceneName, context: SceneContext): Scene {
  const { places, captains, calm } = context;
  const winner = context.winner < 0 ? 0 : (context.winner as 0 | 1);
  const draw = context.winner < 0;
  const cuts = CUTS[name];
  const props: SceneProps = {
    cup: 0,
    cupAt: new Float32Array(3),
    podium: 0,
    winner,
    confetti: 0,
    from: 0,
    coin: { shown: 0, at: new Float32Array(3), spin: 0 },
  };
  /** Place in the team's file: the captain first. */
  const order = new Uint8Array(22);
  for (let team = 0; team < 2; team++) {
    let next = 1;
    for (let k = 0; k < 11; k++) {
      const i = team * 11 + k;
      order[i] = i === captains[team] ? 0 : next++;
    }
  }
  const way = new Float32Array(5);
  const tx = places.tunnel[0];
  const tz = places.tunnel[2];

  const lineX = (i: number): number =>
    i >= 22 ? OFFICIAL_X[i - 22]! : (i < 11 ? -1 : 1) * (SPOT + (10 - order[i]!) * GAP);

  /** An eye kept in the free air. */
  function camera(
    shot: Shot,
    ex: number,
    ey: number,
    ez: number,
    ax: number,
    ay: number,
    az: number,
    fov: number,
    blur: number,
  ): void {
    const { x, z, roof } = places.free;
    look(
      shot,
      Math.max(0.5 - x, Math.min(x - 0.5, ex)),
      Math.max(0.4, Math.min(roof - 0.5, ey)),
      Math.max(0.5 - z, Math.min(z - 0.5, ez)),
      ax,
      ay,
      az,
      fov,
    );
    if (blur > 0) sharpen(shot, blur);
  }

  // Walking off at half time and at the end.
  const plan: Plan | null =
    name === "halftime" || name === "fulltime" ? createPlan(SECONDS[name], 1.6) : null;
  const toss = name === "toss" ? createPlan(1, 0) : null;
  const start = new Float32Array(PEOPLE * 2);
  const velocity = new Float32Array(PEOPLE * 2);
  const heading = new Float32Array(PEOPLE);
  const partner = new Int8Array(PEOPLE);
  const gone = new Uint8Array(PEOPLE);
  let planned = false;

  /** Where everybody is now; officials the match does not have stand by the centre. */
  function read(live: Float32Array, count: number): void {
    const there = people(live);
    for (let i = 0; i < count; i++) {
      const f = person(i);
      const known = i < there;
      start[i * 2] = known ? live[f + Body.pos]! : (i - 23) * 4;
      start[i * 2 + 1] = known ? live[f + Body.pos + 2]! : -5;
      velocity[i * 2] = known ? live[f + Body.vel]! : 0;
      velocity[i * 2 + 1] = known ? live[f + Body.vel + 2]! : 0;
      heading[i] = known ? live[f + Body.yaw]! : 0;
    }
  }

  function goals(count: number, words: Uint32Array): void {
    const p = plan!;
    const full = name === "fulltime";
    partner.fill(-1);
    for (let i = 0; i < count; i++) {
      gone[i] = words[word(i) + About.flags]! & Flag.gone;
      // Those sent off are not there and must not be in anybody's way.
      if (gone[i]) {
        start[i * 2] = 200 + i * 3;
        velocity[i * 2] = velocity[i * 2 + 1] = 0;
      }
    }
    for (let pair = 0; pair < (full ? 6 : 0); pair++) {
      let a = -1;
      let b = -1;
      let best = 16;
      for (let i = 0; i < 11; i++)
        for (let j = 11; j < 22; j++) {
          if (gone[i] || gone[j] || partner[i]! >= 0 || partner[j]! >= 0) continue;
          const d = Math.hypot(
            start[i * 2]! - start[j * 2]!,
            start[i * 2 + 1]! - start[j * 2 + 1]!,
          );
          if (d < best) {
            best = d;
            a = i;
            b = j;
          }
        }
      if (a < 0) break;
      partner[a] = b;
      partner[b] = a;
    }
    for (let i = 0; i < count; i++) {
      const x = start[i * 2]!;
      const z = start[i * 2 + 1]!;
      const offX = tx + ((i % 5) - 2) * 1.2;
      const offZ = tz + 1;
      const j = partner[i]!;
      p.meets[i] = j >= 0 ? 1 : 0;
      p.delay[i] = ((i * 7) % 10) * 0.06;
      p.pace[i] = 1.45 + (i % 4) * 0.12;
      p.facing[i] = yawTo(offX - x, offZ - z);
      p.goal[i * 2] = p.onwards[i * 2] = offX;
      p.goal[i * 2 + 1] = p.onwards[i * 2 + 1] = offZ;
      if (gone[i]) {
        p.pace[i] = 0;
      } else if (j >= 0) {
        const dx = start[j * 2]! - x;
        const dz = start[j * 2 + 1]! - z;
        const d = Math.hypot(dx, dz) || 1;
        p.goal[i * 2] = x + dx / 2 - (dx / d) * 0.45;
        p.goal[i * 2 + 1] = z + dz / 2 - (dz / d) * 0.45;
        p.facing[i] = yawTo(dx, dz);
        p.pace[i] = 2.3;
        p.delay[i] = 0;
      } else if (full && i < 22) {
        // They stay and look to the stand.
        p.goal[i * 2] = x;
        p.goal[i * 2 + 1] = z;
        p.facing[i] = yawTo(0, 1);
      }
    }
    p.run(count, start, velocity, heading);
  }

  function walkOff(t: number, floats: Float32Array, words: Uint32Array, live: Float32Array): void {
    const count = people(floats);
    const p = plan!;
    const there = people(live);
    for (let i = 0; i < count; i++) {
      const flags = words[word(i) + About.flags]!;
      if (flags & Flag.gone) continue;
      p.read(i, t, way);
      place(floats, i, way[0]!, 0, way[1]!, way[4]!, way[2]!, way[3]!);
      // The first moment is the match as it was, act and all.
      if (t < 0.25 && i < there) {
        floats[person(i) + Body.since] = live[person(i) + Body.since]! + t;
        continue;
      }
      const moving = Math.hypot(way[2]!, way[3]!) > 0.3;
      const j = partner[i]!;
      const met = j >= 0 ? Math.max(p.arrived[i]!, p.arrived[j]!) : -1;
      if (j >= 0 && p.arrived[i]! >= 0 && p.arrived[j]! >= 0 && t >= met && t < met + 1.5) {
        const x = way[0]!;
        const z = way[1]!;
        p.read(j, t, way);
        const mx = (x + way[0]!) / 2;
        const mz = (z + way[1]!) / 2;
        acting(floats, words, i, StageAct.shake, 0, t - met, met + 0.6 - t, mx, 1.05, mz);
      } else if (moving || i >= 22 || name === "halftime" || j >= 0) {
        acting(floats, words, i, Act.move, 0, t);
      } else if (draw || (i < 11 ? 0 : 1) === winner) {
        if (!draw && t < 4.5) acting(floats, words, i, Act.celebrate, i % 2 ? 2 : 3, t - 0.25);
        else acting(floats, words, i, StageAct.applaud, 0, t);
      } else acting(floats, words, i, Act.react, i % 3 === 0 ? 0 : 1, t - 0.25);
      words[word(i) + About.flags] = flags & Flag.booked;
    }
  }

  /** Where everybody stands around the centre for the coin. */
  function gather(count: number): void {
    const p = toss!;
    for (let i = 0; i < count; i++) {
      let x = start[i * 2]!;
      let z = start[i * 2 + 1]!;
      const d = Math.hypot(x, z);
      const main = i === captains[0] || i === captains[1] || i === 22;
      if (i === captains[0]) x = -0.55;
      else if (i === captains[1]) x = 0.55;
      else if (i === 22) x = 0;
      if (main) z = i === 22 ? -1 : 0;
      else if (d < 9.2) {
        // Back to the edge of the circle.
        const a = d > 0.1 ? Math.atan2(z, x) : (i < 11 ? Math.PI : 0) + (i % 11) * 0.09;
        x = Math.cos(a) * 9.2;
        z = Math.sin(a) * 9.2;
      }
      p.goal[i * 2] = start[i * 2] = x;
      p.goal[i * 2 + 1] = start[i * 2 + 1] = z;
      p.pace[i] = 0;
      p.meets[i] = 0;
      p.facing[i] = heading[i] =
        i === captains[0] ? yawTo(1, 0) : i === captains[1] ? yawTo(-1, 0) : yawTo(-x, -z);
      velocity[i * 2] = velocity[i * 2 + 1] = 0;
    }
    // A second of standing still pushes apart whoever shares a place.
    p.run(count, start, velocity, heading);
  }

  /** The walk-out, or with `t` past its end the line that it makes. */
  function walkout(t: number, shotNo: number, floats: Float32Array, words: Uint32Array): number {
    const count = people(floats);
    // Where the first of each file is along the way: the picture jumps ahead at each cut.
    const lead =
      shotNo === 0 ? 1 + PACE * t : shotNo === 1 ? 22 + PACE * (t - 3.5) : 47.9 - PACE * (10.4 - t);
    const front = cornerEnd(2.2, tz, LINE_Z, SPOT + 10 * GAP);
    const brake = PACE / 2;
    for (let i = 0; i < count; i++) {
      let x = lineX(i);
      let z: number = LINE_Z;
      let dx = 0;
      let dz = 1;
      let rate = 0;
      if (i >= 22) {
        const end = LINE_Z - tz;
        const raw = lead + 2;
        z = tz + stopAt(raw, end, brake);
        rate = stopRate(raw, end, brake);
      } else {
        const k = order[i]!;
        const side = i < 11 ? -2.2 : 2.2;
        const end = front - k * GAP;
        const raw = lead - k * 1.3;
        corner(side, tz, LINE_Z, stopAt(raw, end, brake), way);
        x = way[0]!;
        z = way[1]!;
        dx = way[2]!;
        dz = way[3]!;
        rate = stopRate(raw, end, brake);
      }
      const v = rate * PACE;
      // Arrived, they turn to the front.
      const turn = Math.min(1, rate * 2);
      const yaw = yawTo(dx * turn, dz * turn + (1 - turn));
      place(floats, i, x, 0, z, yaw, dx * v, dz * v);
      acting(floats, words, i, v > 0.05 ? StageAct.walkOut : StageAct.lineUp, 0, t);
    }
    return Math.max(tz + lead, tz);
  }

  return {
    seconds: SECONDS[name],
    props,
    play(t, dt, floats, words, live, shot) {
      const count = people(floats);
      let n = 0;
      while (n + 1 < cuts.length && t >= cuts[n + 1]!) n++;
      const cut = t - dt <= cuts[n]! && (n > 0 || t - dt <= 0);
      const tau = t - cuts[n]!;
      // What the camera has moved by.
      const c = calm ? tau / 3 : tau;
      const { free, top, radius } = places;
      props.cup = props.podium = props.confetti = props.coin.shown = 0;
      ball(floats, -50);

      if (name === "arrival") {
        for (let i = 0; i < count; i++) hide(floats, words, i, places.tunnel);
        if (n === 0) {
          // From over the roofs of the town, low enough to see the walls and into the light.
          const a = 0.55 + c * (calm ? 0.015 : 0.05);
          const r = radius * 2 + 20 - c * 5;
          look(shot, Math.sin(a) * r, top * 2 + 20 - c * 2, Math.cos(a) * r, 0, top * 0.3, 0, 0.62);
        } else
          camera(
            shot,
            -0.75 * free.x + c * 2.5,
            free.roof - 1.5 - c * 0.6,
            0.85 * free.z,
            4,
            0,
            -6,
            0.75,
            0,
          );
      } else if (name === "walkout") {
        const z = walkout(t, n, floats, words);
        if (n === 0)
          camera(shot, 0.4, 0.55 + c * 0.08, tz + 15 - c * 0.5, 0, 1.4, tz + 4, 0.4, 0.16);
        else if (n === 1) {
          const along = calm ? tz + 22 + PACE * c : z;
          camera(shot, -6.2, 1.65, along + 3.5, -1, 1.4, along - 1, 0.45, 0.14);
        } else camera(shot, -3 + c * 0.9, 9, 26, 0, 0.8, LINE_Z, 0.62 - c * 0.012, 0);
      } else if (name === "lineup") {
        walkout(99, 2, floats, words);
        for (let i = 0; i < count; i++) acting(floats, words, i, StageAct.lineUp, 0, t);
        if (n === 0) {
          const x = -13 + 1.6 * c;
          camera(shot, x - 0.8, 1.65, LINE_Z + 3.6, x + 0.4, 1.55, LINE_Z, 0.34, 0.35);
        } else {
          camera(shot, 8 - c * 0.7, 3.2, LINE_Z - 9, 1, 1.5, LINE_Z + 4, 0.6, 0);
          shot.focus = 10;
          shot.blur = 0.25;
        }
      } else if (name === "toss") {
        if (!planned || t - dt <= 0) {
          read(live, count);
          gather(count);
          planned = true;
        }
        for (let i = 0; i < count; i++) {
          toss!.read(i, 1, way);
          place(floats, i, way[0]!, 0, way[1]!, way[4]!, 0, 0);
          const captain = i === captains[0] || i === captains[1];
          if (captain && t < 2.3)
            acting(floats, words, i, StageAct.shake, 0, t, 1.1 - t, 0, 1.05, 0);
          else if (i === 22 && t >= 2.3)
            acting(floats, words, i, StageAct.toss, 0, t - 2.3, 2.8 - t, 0, 1.15, -0.6);
          else acting(floats, words, i, Act.move, 0, t);
        }
        const up = t - 2.8;
        if (up >= 0) {
          props.coin.shown = 1;
          props.coin.at[0] = 0;
          props.coin.at[1] = Math.max(0.01, 1.15 + 5 * up - 4.9 * up * up);
          props.coin.at[2] = -0.6 + Math.min(up, 1.3) * 0.2;
          props.coin.spin = Math.min(up, 1.3) * 26;
        } else ball(floats, -50);
        if (n === 0) camera(shot, 1.2 - c * 0.25, 1.55, 5.6 - c * 0.2, 0, 1.25, -0.3, 0.36, 0.55);
        else
          camera(
            shot,
            -3.4 + c * 0.25,
            1.1,
            3.6,
            0,
            1.5 + Math.max(0, props.coin.at[1]! - 1.15) * 0.35,
            -0.6,
            0.5,
            0.6,
          );
      } else if (name === "halftime" || name === "fulltime") {
        if (!planned || t - dt <= 0) {
          read(live, count);
          goals(count, words);
          planned = true;
        }
        walkOff(t, floats, words, live);
        const full = name === "fulltime";
        if (!full && n === 0) camera(shot, -6 + c * 0.8, 7, 30, -3, 0.5, -8, 0.6, 0);
        else if (!full) camera(shot, 3 - c * 0.3, 2.5, tz + 4, 0, 1.3, -10, 0.5, 0.45);
        else if (n < 2) {
          // Somebody of the winners close by; then the first two who shake hands.
          let who = captains[winner];
          if (n === 1) for (let i = 10; i >= 0; i--) if (partner[i]! >= 0) who = i;
          plan!.read(who, cuts[n]!, way);
          const x = way[0]!;
          const z = way[1]!;
          // High enough to pass over whoever stands in between.
          camera(shot, x + (n ? 4.5 : 1.2) - c * 0.3, 3.1, z + (n ? 7 : 8), x, 1.3, z, 0.28, 0.75);
        } else camera(shot, -12 + c * 1.2, 11, 34, 0, 0.5, -8, 0.7, 0);
      } else if (name === "cup") {
        const lift = 5;
        const u = Math.min(1, Math.max(0, (t - lift) / 1.2));
        const rise = u * u * (3 - 2 * u);
        const cupY = PODIUM.low + 1.25 + 0.8 * rise;
        const cupZ = PODIUM.z + 0.85;
        let back = 0;
        let fore = 0;
        for (let i = 0; i < count; i++) {
          if (i >= 22 || (i < 11 ? 0 : 1) !== winner) {
            hide(floats, words, i, places.tunnel);
            continue;
          }
          const captain = i === captains[winner];
          // Five in front with the captain in their middle, six behind and higher.
          const front = captain || fore < 4;
          const slot = captain ? 2 : front ? (fore < 2 ? fore : fore + 1) : back;
          if (!captain) {
            if (front) fore++;
            else back++;
          }
          const x = front ? slot - 2 : slot - 2.5;
          place(
            floats,
            i,
            x,
            front ? PODIUM.low : PODIUM.high,
            PODIUM.z + (front ? 0.5 : -0.6),
            yawTo(0, 1),
            0,
            0,
          );
          if (captain) acting(floats, words, i, StageAct.lift, 0, t, NEVER, 0, cupY, cupZ);
          else if (t >= lift)
            acting(floats, words, i, Act.celebrate, i % 2 ? 2 : 3, t - lift + (i % 3) * 0.1);
          else acting(floats, words, i, StageAct.applaud, 0, t + i * 0.13);
        }
        props.cup = props.podium = 1;
        props.cupAt[0] = 0;
        props.cupAt[1] = cupY;
        props.cupAt[2] = cupZ;
        props.from = lift;
        props.confetti = t >= lift ? 1 : 0;
        if (n === 0) camera(shot, -3 + c * 0.6, 4, 6 - c * 0.5, 0, 1.6, PODIUM.z, 0.55, 0.3);
        else if (n === 1)
          camera(shot, 1.6 - c * 0.15, 1.9, cupZ + 6 - c * 0.2, 0, cupY - 0.15, cupZ, 0.3, 0.7);
        else if (n === 2) {
          camera(shot, 2.8 - c * 0.3, 0.6, cupZ + 4.2, 0, 2.6, PODIUM.z, 0.7, 0.35);
          shot.roll = calm ? 0 : 0.04;
        } else {
          const a = -0.7 + c * 0.22;
          camera(shot, Math.sin(a) * 9, 3, PODIUM.z + Math.cos(a) * 9, 0, 1.6, PODIUM.z, 0.55, 0.3);
        }
      } else {
        // Warm-up: a ring of players in each half, four rounds in one turn of the camera.
        const turn = (2 * Math.PI * t) / 90;
        for (let i = 0; i < count; i++) {
          const official = i >= 22;
          const home = i < 11;
          const r = official ? 4 : 12;
          const cx = official ? 0 : home ? -22 : 22;
          const spin = home || official ? 1 : -1;
          const laps = official ? 12 : 4;
          const a = spin * laps * turn + (2 * Math.PI * (i % 11)) / (official ? 3 : 11);
          const speed = (spin * r * laps * 2 * Math.PI) / 90;
          const vx = Math.cos(a) * speed;
          const vz = -Math.sin(a) * speed;
          place(floats, i, cx + Math.sin(a) * r, 0, Math.cos(a) * r, yawTo(vx, vz), vx, vz);
          acting(floats, words, i, Act.move, 0, t);
        }
        const a = calm ? turn / 3 : turn;
        camera(
          shot,
          Math.sin(a) * free.x * 0.8,
          Math.min(free.roof - 2, 17),
          Math.cos(a) * free.z * 0.8,
          0,
          0,
          0,
          0.7,
          0,
        );
      }
      floats[Match.power] = floats[Match.power + 1] = floats[Match.power + 2] = 0;
      return cut;
    },
  };
}
