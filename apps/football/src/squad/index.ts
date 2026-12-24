/**
 * Everybody on the pitch, and the ball. The way of a person to the screen:
 * sim (`Body`, `About`) → `Mover` (moves/mover.ts) writes a `Pose` and bends the `Rig` with it, cloth and all → a body from body.ts wears it.
 */
import type { Character } from "@vektor/engine";
import {
  About,
  Flag,
  Match,
  Now,
  PEOPLE,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  PLAYERS,
} from "@vektor/football-wasm";
import { createRig, type Rig, toMatrices } from "@vektor/people";
import { linear } from "../colour";
import type { Part, Stage } from "../part";
import { createBall } from "./ball";
import { mouldDummy } from "./body";
import { Mover } from "./moves/mover";

export interface Figure {
  readonly rig: Rig;
  readonly mover: Mover;
  /** Effort, joy, anger, pain, 0..1 each: for the face. */
  readonly mood: Float32Array;
}

export function createSquad(stage: Stage): Part {
  const { engine, seen, fixture } = stage;
  const dummy = mouldDummy();
  const skin = engine.addSkin(dummy);
  const looks = fixture.kits.map((kit) =>
    engine.addMaterial({ baseColor: linear(kit.shirt), roughness: 0.75 }),
  );
  const keeper = engine.addMaterial({ baseColor: linear("#39d26a"), roughness: 0.75 });
  const official = engine.addMaterial({ baseColor: linear("#16181c"), roughness: 0.75 });
  const figures: Figure[] = [];
  const bodies: Character[] = [];
  for (let i = 0; i < PEOPLE; i++) {
    const rig = createRig(dummy.rest);
    const mover = new Mover(rig, i);
    figures.push({ rig, mover, mood: mover.mood });
    const look = i >= PLAYERS ? official : i % 11 ? looks[i < 11 ? 0 : 1]! : keeper;
    bodies.push(engine.addCharacter(skin, look));
  }
  const ball = createBall(stage);
  /** The ball between somebody's hands: where, and how surely. */
  const carry = new Float32Array(4);
  return {
    update() {
      const { words } = seen;
      carry[3] = 0;
      for (let i = 0; i < PEOPLE; i++) {
        const body = bodies[i]!;
        const f = Match.players + i * PLAYER_FLOATS;
        const w = Now.players + i * PLAYER_WORDS;
        body.visible = (words[w + About.flags]! & Flag.gone) === 0;
        if (!body.visible) continue;
        const { mover, rig } = figures[i]!;
        mover.update(seen, i, f, w);
        if (mover.carry[3]! > carry[3]!) carry.set(mover.carry);
        toMatrices(rig, body.matrices);
      }
      ball.update(carry);
    },
  };
}
