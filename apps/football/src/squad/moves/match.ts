/** Measures how people move over a whole match: for the test, and for whoever tunes. */
import {
  About,
  Act,
  Body,
  Flag,
  Match,
  Now,
  Part,
  PEOPLE,
  PLAYER_FLOATS,
  PLAYER_WORDS,
} from "@vektor/football-wasm";
import { bone, createRig } from "@vektor/people";
import type { Sim } from "@vektor/shell";
import { blank, REST } from "../scenes";
import { kickOff, tick } from "../strip";
import { Is } from "./gait";
import { Mover } from "./mover";

export interface Measured {
  /** Per kind of contact: gaps in metres between what meets the ball and the ball's skin. */
  gaps: Map<string, number[]>;
  /** Those of more than 4 cm. */
  missed: { gap: number; what: string }[];
  /** Of feet that stand: metres the sole moved in a frame. */
  slides: number[];
  /** Largest way of a joint against the body in one frame, metres, and what was done then. */
  leaps: { far: number; what: string }[];
  /** Joints below the grass: how deep, and in which act. */
  deep: Map<string, number>;
  /** Milliseconds per person and frame. */
  cost: number;
}

const ACTS = Object.fromEntries(Object.entries(Act).map(([k, v]) => [v, k]));
const b = (name: string): number => bone(name) * 3;
const FEET = [
  [b("footL"), b("toeL")],
  [b("footR"), b("toeR")],
] as const;
const LEGS = [
  [b("thighL"), b("shinL")],
  [b("thighR"), b("shinR")],
] as const;
const WATCHED = [
  "head",
  "hips",
  "chest",
  "handL",
  "handR",
  "foreL",
  "foreR",
  "shinL",
  "shinR",
  "footL",
  "footR",
];
const JOINTS = WATCHED.map(b);

/** Distance of a point from the line between two others. */
function off(at: Float32Array, p: number, q: number, x: number, y: number, z: number): number {
  const [ax, ay, az] = [at[p]!, at[p + 1]!, at[p + 2]!];
  // The foot goes on beyond the joint of the toes.
  const [dx, dy, dz] = [at[q]! - ax, at[q + 1]! - ay, at[q + 2]! - az].map((d) => d * 1.45) as [
    number,
    number,
    number,
  ];
  const t = Math.min(
    1,
    Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)),
  );
  return Math.hypot(ax + dx * t - x, ay + dy * t - y, az + dz * t - z);
}

export function measure(sim: Sim, seed: number, ticks: number, minutes = 4): Measured {
  kickOff(sim, seed, minutes);
  const seen = blank();
  const movers = Array.from({ length: PEOPLE }, (_, i) => new Mover(createRig(REST), i));
  const out: Measured = {
    gaps: new Map(),
    missed: [],
    slides: [],
    leaps: [],
    deep: new Map(),
    cost: 0,
  };
  const old = movers.map(() => new Float32Array(JOINTS.length * 3));
  const toes = new Float32Array(PEOPLE * 6);
  const stood = new Uint8Array(PEOPLE * 2);
  const last = new Float32Array(PEOPLE * 3).fill(99);
  const ready = new Uint8Array(PEOPLE);
  const turn = new Float32Array(PEOPLE);
  /** How long the contact was known before. */
  const led = new Float32Array(PEOPLE);
  let spent = 0;
  for (let n = 0; n < ticks; n++) {
    tick(sim, seen);
    const from = performance.now();
    for (let i = 0; i < PEOPLE; i++)
      movers[i]!.update(seen, i, Match.players + i * PLAYER_FLOATS, Now.players + i * PLAYER_WORDS);
    spent += performance.now() - from;
    for (let i = 0; i < PEOPLE; i++) {
      const [f, w] = [Match.players + i * PLAYER_FLOATS, Now.players + i * PLAYER_WORDS];
      const { floats, words } = seen;
      const m = movers[i]!;
      const { at } = m.rig;
      if (words[w + About.flags]! & Flag.gone) continue;
      const act = words[w + About.act]!;
      const name = ACTS[act] ?? String(act);
      const what = `${n}#${i} ${name}/${m.variant} t=${m.since.toFixed(2)} in=${m.meetIn.toFixed(2)} v=${m.speed.toFixed(1)} phase=${m.phase} own=${m.own.toFixed(2)} turned=${Math.abs(Math.atan2(Math.sin(m.yaw - turn[i]!), Math.cos(m.yaw - turn[i]!))).toFixed(2)}`;
      turn[i] = m.yaw;
      const known = floats[f + Body.meetIn]!;
      if (known > 5 || known > last[i * 3 + 2]! || last[i * 3 + 2]! < 0) led[i] = known;
      const jumped = Math.hypot(floats[f]! - last[i * 3]!, floats[f + 2]! - last[i * 3 + 1]!) > 0.5;
      // The ball is met in the frame in which `meetIn` comes to 0.
      const left = floats[f + Body.meetIn]!;
      const part = words[w + About.part]!;
      if (
        !jumped &&
        m.carry[3] === 0 &&
        left <= 0.001 &&
        left > -0.0161 &&
        part !== Part.none &&
        last[i * 3 + 2]! < 50
      ) {
        const p = f + Body.meetAt;
        const [x, y, z] = [floats[p]!, floats[p + 1]!, floats[p + 2]!];
        let gap = 0;
        if (part === Part.leftFoot || part === Part.rightFoot) {
          const [a, q] = FEET[part === Part.leftFoot ? 0 : 1]!;
          gap = off(at, a, q, x, y, z) - 0.11 - 0.04;
          // A thigh may take it as well; `off` goes on beyond the second joint, so from the knee up.
          const [hip, knee] = LEGS[part === Part.leftFoot ? 0 : 1]!;
          if (y > 0.45) gap = Math.min(gap, off(at, knee, hip, x, y, z) - 0.11 - 0.07);
        } else if (part === Part.head)
          gap = off(at, b("head"), b("neck"), x, y - 0.1, z) - 0.11 - 0.1;
        else if (part === Part.chest) gap = off(at, b("chest"), b("neck"), x, y, z) - 0.11 - 0.12;
        else {
          const [l, r] = [b("middle1L"), b("middle1R")];
          gap =
            Math.min(
              Math.hypot(at[l]! - x, at[l + 1]! - y, at[l + 2]! - z),
              Math.hypot(at[r]! - x, at[r + 1]! - y, at[r + 2]! - z),
            ) - 0.13;
        }
        const list = out.gaps.get(name) ?? [];
        list.push(gap);
        if (gap > 0.04)
          out.missed.push({
            gap,
            what: `${what} at ${[...m.meet].map((v) => v.toFixed(2)).join()} led=${led[i]!.toFixed(2)}`,
          });
        out.gaps.set(name, list);
      }
      for (let s = 0; s < 2; s++) {
        const stands = m.gait.feet[s]!.is === Is.stands && !m.ownFeet && !m.kick.guides(s);
        const o = i * 6 + s * 3;
        const t = FEET[s]![1];
        if (stands && stood[i * 2 + s] && ready[i] && !jumped)
          out.slides.push(Math.hypot(at[t]! - toes[o]!, at[t + 2]! - toes[o + 2]!));
        stood[i * 2 + s] = stands ? 1 : 0;
        for (let c = 0; c < 3; c++) toes[o + c] = at[t + c]!;
      }
      let far = 0;
      let who = "";
      JOINTS.forEach((j, k) => {
        const [x, y, z] = [at[j]! - m.x, at[j + 1]!, at[j + 2]! - m.z];
        const q = old[i]!;
        const d = Math.hypot(x - q[k * 3]!, y - q[k * 3 + 1]!, z - q[k * 3 + 2]!);
        if (d > far) {
          far = d;
          who = WATCHED[k]!;
        }
        q.set([x, y, z], k * 3);
        if (y < -0.02)
          out.deep.set(
            `${name} ${WATCHED[k]}`,
            Math.max(-y, out.deep.get(`${name} ${WATCHED[k]}`) ?? 0),
          );
      });
      if (ready[i] && !jumped) out.leaps.push({ far, what: `${who} ${what}` });
      ready[i] = 1;
      last.set([floats[f]!, floats[f + 2]!, left], i * 3);
    }
  }
  out.leaps.sort((p, q) => q.far - p.far);
  out.leaps.length = Math.min(out.leaps.length, 4000);
  out.cost = spent / ticks / PEOPLE;
  return out;
}
export const share = (values: readonly number[], part: number): number =>
  values.toSorted((p, q) => p - q)[Math.min(values.length - 1, Math.floor(values.length * part))] ??
  0;
