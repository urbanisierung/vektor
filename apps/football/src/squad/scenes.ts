/** Moves made up for stills and tests: somebody alone does one thing. See `SCENES`; `strip.ts` and `lab.ts` draw them. */
import {
  About,
  Act,
  Body,
  Flag,
  LAYOUT,
  Match,
  Now,
  openBoard,
  options,
  Part,
  PLAYER_FLOATS,
  PLAYER_WORDS,
} from "@vektor/football-wasm";
import { bone, createRig, restPose, AVERAGE, toMatrices } from "@vektor/people";
import type { Sim } from "@vektor/shell";
import { CLUBS } from "../clubs/list";
import { sheetOf } from "../clubs/squads";
import { type Seen, StageAct } from "../part";
import { mouldDummy } from "./dummy";
import { Mover } from "./moves/mover";

const F = Match.players;
const W = Now.players;
export const REST = restPose({ ...AVERAGE, height: 1.8, shoulders: 1.08 });
export const blank = (): Seen => ({
  floats: new Float32Array(LAYOUT.floats),
  words: new Uint32Array(LAYOUT.words),
  replay: false,
  scene: false,
  dt: 1 / 60,
  cut: false,
});

type V3 = readonly [number, number, number];
interface Deed {
  act: number;
  variant?: number;
  part?: number;
  /** Seconds until the ball is met, where (from the body then: right, up, ahead), what it gets. */
  meet?: number;
  at?: V3;
  go?: V3;
  /** Seconds the act lasts. */
  long: number;
}
/** One person, all in seconds: speed ahead and to the right, turning, and what they do from second 1 on. */
export interface Scene {
  v?: (t: number) => readonly [ahead: number, right: number];
  turn?: (t: number) => number;
  act?: Deed;
  keeper?: boolean;
}
export type Numbers = (key: string, or: number) => number;
const flat = (act: number, long: number, variant = 0): Scene => ({ act: { act, variant, long } });
const kick = (act: number, meet: number, at: V3, go: V3, v: number, part: number): Scene => ({
  v: (t) => [t < 1 ? v : v * 0.55, 0],
  act: { act, part, meet, at, go, long: 0.55 },
});
const RIGHT = Part.rightFoot;
export const SCENES: Record<string, (n: Numbers) => Scene> = {
  idle: () => ({}),
  run: (n) => ({ v: () => [n("v", 6), n("side", 0)], turn: () => n("turn", 0) }),
  start: (n) => ({ v: (t) => [Math.min(n("v", 8), Math.max(0, t - 1) * 6), 0] }),
  stop: (n) => ({ v: (t) => [Math.max(0, n("v", 7.5) - Math.max(0, t - 1) * 9), 0] }),
  pass: (n) =>
    kick(
      Act.pass,
      n("meet", 0.15),
      [n("x", 0.15), 0.11, n("z", 0.45)],
      [n("gx", 0), 0, n("gz", -14)],
      n("v", 3),
      n("part", RIGHT),
    ),
  shoot: (n) =>
    kick(
      Act.shoot,
      n("meet", 0.217),
      [n("x", 0.2), 0.11, n("z", 0.5)],
      [n("gx", 0), 4, -27],
      n("v", 4),
      n("part", RIGHT),
    ),
  loft: (n) =>
    kick(
      Act.loft,
      n("meet", 0.2),
      [n("x", 0.2), 0.11, n("z", 0.5)],
      [n("gx", 0), 11, -17],
      n("v", 3),
      n("part", RIGHT),
    ),
  volley: (n) =>
    kick(
      Act.volley,
      0.167,
      [n("x", 0.3), n("y", 0.75), n("z", 0.5)],
      [n("gx", 0), 2, -22],
      n("v", 1),
      RIGHT,
    ),
  tackle: (n) =>
    kick(Act.tackle, 0.117, [n("x", 0.1), 0.11, n("z", 0.9)], [0, 0, -3], n("v", 4), RIGHT),
  dribble: (n) => ({
    v: () => [n("v", 5), 0],
    act: {
      act: Act.move,
      part: RIGHT,
      meet: n("meet", 0.3),
      at: [0.1, 0.11, n("z", 0.6)],
      go: [0, 0, -7],
      long: 0.5,
    },
  }),
  head: (n) => ({
    v: () => [n("v", 2), 0],
    act: {
      act: Act.head,
      variant: n("variant", 0),
      part: Part.head,
      meet: n("meet", 0.167),
      at: [n("x", 0), n("y", 2.2), n("z", 0.3)],
      go: [0, 0, -13],
      long: n("long", 0.47),
    },
  }),
  trap: (n) => ({
    v: () => [n("v", 2), 0],
    act: {
      act: Act.trap,
      part: n("part", RIGHT),
      meet: 0.2,
      at: [n("x", 0.15), n("y", 0.11), n("z", 0.45)],
      go: [0, 0, -2],
      long: 0.4,
    },
  }),
  slide: (n) => ({
    v: (t) => [t < 1 ? 6 : Math.max(0, 7.5 - (t - 1) * 7), 0],
    act: {
      act: Act.slide,
      part: n("part", RIGHT),
      meet: 0.167,
      at: [n("x", 0.1), 0.11, n("z", 1)],
      go: [0, 0, -7],
      long: 1.03,
    },
  }),
  fall: (n) => ({
    v: (t) => [t < 1 ? n("v", 6) : Math.max(0, n("v", 6) - (t - 1) * 5), 0],
    act: { act: Act.fall, variant: n("variant", 0), long: 1.83 },
  }),
  stumble: (n) => ({
    v: () => [n("v", 5), 0],
    act: { act: Act.stumble, variant: n("variant", 0), long: 0.5 },
  }),
  dive: (n) => {
    const s = n("variant", 1) ? 1 : -1;
    const meet = n("meet", 0.4);
    const x = n("x", 2.2);
    return {
      keeper: true,
      v: (t) => [
        0,
        t < 1
          ? 0
          : t < 1 + meet
            ? (s * Math.max(0, x - 1.1)) / meet
            : Math.max(0, 1 - (t - 1 - meet) * 3) * s,
      ],
      act: {
        act: Act.dive,
        variant: n("variant", 1),
        part: Part.bothHands,
        meet,
        at: [s * Math.min(x, 1.1), n("y", 1), 0.3],
        go: [0, 0, 0],
        long: 1.33,
      },
    };
  },
  catch: (n) => ({
    keeper: true,
    act: {
      act: Act.catch,
      part: Part.bothHands,
      meet: 0.25,
      at: [n("x", 0.2), n("y", 1.3), 0.4],
      go: [0, 0, 0],
      long: 0.33,
    },
  }),
  punch: (n) => ({
    keeper: true,
    act: {
      act: Act.punch,
      part: Part.bothHands,
      meet: 0.25,
      at: [n("x", 0.2), n("y", 2.3), 0.4],
      go: [0, 3, -12],
      long: 0.7,
    },
  }),
  hold: (n) => ({ keeper: true, v: () => [n("v", 0), 0], ...flat(Act.hold, 3, n("variant", 0)) }),
  throw: () => ({
    keeper: true,
    act: {
      act: Act.throw,
      part: Part.rightHand,
      meet: 0.367,
      at: [0, 1.3, 0.2],
      go: [0, 6, -14],
      long: 0.67,
    },
  }),
  throwin: () => ({
    act: {
      act: Act.throwIn,
      part: Part.bothHands,
      meet: 0.367,
      at: [0, 2.1, 0.2],
      go: [0, 2, -10],
      long: 0.67,
    },
  }),
  trick: (n) => ({
    v: () => [n("v", 3), 0],
    act: {
      act: Act.trick,
      variant: n("variant", 0),
      part: n("part", RIGHT),
      meet: 0.25,
      at: [0.1, 0.11, 0.5],
      go: [0, 0, -3],
      long: n("long", 0.7),
    },
  }),
  celebrate: (n) => ({ v: () => [n("v", 0), 0], ...flat(Act.celebrate, 7, n("variant", 0)) }),
  react: (n) => ({ v: () => [n("v", 0), 0], ...flat(Act.react, n("long", 3), n("variant", 0)) }),
  signal: (n) => ({ v: () => [n("v", 0), 0], ...flat(Act.signal, n("long", 3), n("variant", 0)) }),
  stage: (n) => ({
    v: () => [n("v", 0), 0],
    act: {
      act: n("act", StageAct.lineUp),
      variant: n("variant", 0),
      meet: 1,
      at: [0.1, n("y", 1.1), 0.5],
      go: [0, 0, 0],
      long: 4,
    },
  }),
};
/** Acts whose ball comes in from ahead. */
const COMES: ReadonlySet<number> = new Set([
  Act.head,
  Act.trap,
  Act.dive,
  Act.catch,
  Act.punch,
  Act.volley,
]);

/** Lets a scene play; `each` sees every frame, with the seconds since the act began. */
export function play(scene: Scene, seconds: number, seen: Seen, each: (t: number) => void): void {
  const { floats: o, words } = seen;
  const { act } = scene;
  const h = seen.dt;
  let [x, z, yaw] = [0, 0, 0];
  let before: V3 | undefined;
  const contact = [0, 0.11, -6];
  let met = false;
  words[Now.phase] = 1;
  words[Now.owner] = 255;
  o.set(contact, Match.pos);
  o[F + Body.breath] = 1;
  words[W + About.flags] = scene.keeper ? Flag.keeper : 0;
  const speed = (t: number): V3 => {
    const [a, r] = scene.v?.(t) ?? [0, 0];
    return [-Math.sin(yaw) * a + Math.cos(yaw) * r, 0, -Math.cos(yaw) * a - Math.sin(yaw) * r];
  };
  const total = Math.round((1 + seconds) / h);
  for (let n = 0; n < total; n++) {
    const t = n * h;
    if (n > 0) yaw += (scene.turn?.(t) ?? 0) * h;
    const v = speed(t);
    before ??= v;
    if (n > 0) {
      x += v[0] * h;
      z += v[2] * h;
    }
    o.set([x, 0, z, ...v, (v[0] - before[0]) / h, 0, (v[2] - before[2]) / h, yaw], F);
    before = v;
    const since = t - 1;
    const on = act !== undefined && since >= -1e-6 && since < act.long;
    words[W + About.act] = on ? act.act : Act.move;
    words[W + About.variant] = on ? (act.variant ?? 0) : 0;
    words[W + About.part] = on ? (act.part ?? 0) : 0;
    o[F + Body.since] = on ? since : t;
    o[F + Body.meetIn] = 99;
    if (act?.meet !== undefined && since >= -1e-6) {
      if (!met) {
        met = true;
        let [px, pz] = [x, z];
        for (let q = 1; q * h <= act.meet + 1e-6; q++) {
          const w = speed(t + q * h);
          px += w[0] * h;
          pz += w[2] * h;
        }
        const [r, up, a] = act.at!;
        contact[0] = px + Math.cos(yaw) * r - Math.sin(yaw) * a;
        contact[1] = up;
        contact[2] = pz - Math.sin(yaw) * r - Math.cos(yaw) * a;
        o.set(contact, F + Body.meetAt);
        o.set(act.go!, F + Body.aim);
      }
      const later = Math.max(0, since - act.meet);
      const early = Math.max(0, act.meet - since);
      for (let c = 0; c < 3; c++) o[Match.pos + c] = contact[c]! + act.go![c]! * later;
      if (COMES.has(act.act)) o[Match.pos + 2]! -= early * 14;
      if (on) o[F + Body.meetIn] = act.meet - since;
    }
    each(since);
  }
}
