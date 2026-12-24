/**
 * Everybody on the pitch, and the ball. The way of a person to the screen:
 * sim (`Body`, `About`) → `Mover` (moves/mover.ts) writes a `Pose` and bends the `Rig` with it, cloth and all → a body from body.ts wears it.
 */
import type { Character, Engine } from "@vektor/engine";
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
        // Whom the camera does not see moves every other frame.
        if (behind(engine.camera, seen.floats, f) && mover.pause(seen, f)) continue;
        mover.update(seen, i, f, w);
        if (mover.carry[3]! > carry[3]!) carry.set(mover.carry);
        toMatrices(rig, body.matrices);
      }
      ball.update(carry);
    },
  };
}
