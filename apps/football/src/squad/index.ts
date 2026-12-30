/**
 * Everybody on the pitch, and the ball. The way of a person to the screen:
 * sim (`Body`, `About`) → `Mover` (moves/mover.ts) writes a `Pose` and bends the `Rig` with it, cloth and all → a body of the cast wears it.
 */
import { inTurn } from "@vektor/shell";
import type { Engine } from "@vektor/engine";
import {
  About,
  Act,
  Body,
  Flag,
  Match,
  Now,
  PEOPLE,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  PLAYERS,
} from "@vektor/football-wasm";
import { bone, BONES, createRig, P, type Rig, toMatrices } from "@vektor/people";
import type { Part, Stage } from "../part";
import { createBall } from "./ball";
import { createCast } from "./cast";
import { createHeld } from "./held";
import { Mover } from "./moves/mover";
import { soles } from "./soles";

export interface Figure {
  readonly rig: Rig;
  readonly mover: Mover;
  /** Effort, joy, anger, pain, 0..1 each: for the face. */
  readonly mood: Float32Array;
}

/** Outside the picture, with room for a shadow that falls into it. */
function behind(
  { position: p, target: t, fov }: Engine["camera"],
  floats: Float32Array,
  f: number,
): boolean {
  const [ax, ay, az] = [t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!];
  const [bx, by, bz] = [floats[f]! - p[0]!, floats[f + 1]! + 1 - p[1]!, floats[f + 2]! - p[2]!];
  const far = Math.hypot(bx, by, bz);
  const angle = Math.acos(
    (ax * bx + ay * by + az * bz) / Math.max(far * Math.hypot(ax, ay, az), 1e-3),
  );
  return far > 6 && angle > Math.min(fov * 1.2 + 6 / far, 2.6);
}

/** Wet foreheads after a few minutes, dripping when worn out. */
const sweatOf = (breath: number): number => Math.min(1, 0.15 + 1.1 * (1 - breath));
const HAND = bone("handR") * 16;
/** What soils a kit. */
const DIRTY: ReadonlySet<number> = new Set([Act.slide, Act.dive, Act.fall]);

export async function createSquad(stage: Stage): Promise<Part> {
  const { engine, seen, fixture } = stage;
  const cast = await createCast(engine, fixture);
  await cast.far;
  const figureOf = (i: number): Figure => {
    const rig = createRig(cast.restOf(i));
    const mover = new Mover(rig, i);
    return { rig, mover, mood: mover.mood };
  };
  const figures = Array.from({ length: PEOPLE }, (_, i) => figureOf(i));
  const held = figures.slice(PLAYERS).map(({ rig }) => createHeld(engine, rig.rest));
  const matrices = new Float32Array(BONES * 16);
  /** Who of the squad is in each place, and who shall be. */
  const shirts = Array.from({ length: PLAYERS }, (_, i) => i % 11);
  const dirt = new Float32Array(PEOPLE);
  const muddy = fixture.sky === "rain" || fixture.sky === "snow" ? 0.35 : 0.14;
  let sinceState = 1;
  const change = async (i: number, shirt: number): Promise<void> => {
    shirts[i] = shirt;
    await cast.replace(i, shirt);
    figures[i] = figureOf(i);
    dirt[i] = 0;
  };
  const ball = await inTurn(() => createBall(stage));
  /** The ball between somebody's hands: where, and how surely. */
  const carry = new Float32Array(4);
  return {
    async settle() {
      await cast.ready;
    },
    update() {
      const { words, floats, dt } = seen;
      carry[3] = 0;
      sinceState += dt;
      const state = sinceState > 0.5;
      if (state) sinceState = 0;
      for (let i = 0; i < PEOPLE; i++) {
        const f = Match.players + i * PLAYER_FLOATS;
        const w = Now.players + i * PLAYER_WORDS;
        const official = i >= PLAYERS;
        const shirt = words[w + About.shirt]!;
        // A replay may show who has left since: only the match itself changes people. Shirt 0 is the keeper's, or no match yet.
        if (shirt && !official && !seen.replay && shirt !== shirts[i]) void change(i, shirt);
        if (words[w + About.flags]! & Flag.gone) {
          cast.show(i, null);
          soles(engine.floods.feet, i, null);
          if (official) held[i - PLAYERS]!.update(0, matrices, HAND);
          continue;
        }
        if (DIRTY.has(words[w + About.act]!) && floats[f + Body.since]! > 0.3)
          dirt[i] = Math.min(0.9, dirt[i]! + dt * muddy);
        if (state) cast.look(i, sweatOf(floats[f + Body.breath]!), dirt[i]!);
        const { mover, rig, mood } = figures[i]!;
        // Whom the camera does not see moves every other frame.
        if (behind(engine.camera, floats, f) && mover.pause(seen, f)) continue;
        mover.update(seen, i, f, w);
        if (mover.carry[3]! > carry[3]!) carry.set(mover.carry);
        cast.pull(i, mover.pose[P.spine + 1]!, mover.pose[P.spine + 2]!);
        cast.show(i, rig, mood);
        soles(engine.floods.feet, i, rig);
        if (!official) continue;
        if (mover.holds) toMatrices(rig, matrices);
        held[i - PLAYERS]!.update(mover.holds, matrices, HAND);
      }
      if (dt > 0 || state) cast.write();
      ball.update(carry);
    },
  };
}
