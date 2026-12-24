/**
 * The 22 on the pitch, and the ball. The way of a player to the screen:
 * sim (`Body`, `About`) → motion.ts writes a `Pose` → pose.ts of packages/people bends the `Rig` → a body from body.ts wears it.
 */
import type { Character } from "@vektor/engine";
import {
  About,
  Flag,
  Match,
  Now,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  PLAYERS,
} from "@vektor/football-wasm";
import { apply, createRig, type Pose, type Rig, standing, toMatrices } from "@vektor/people";
import { linear } from "../colour";
import type { Part, Stage } from "../part";
import { createBall } from "./ball";
import { mouldDummy } from "./body";
import { move } from "./motion";

export interface Figure {
  readonly rig: Rig;
  readonly pose: Pose;
  /** How the pose begins from: standing still. */
  readonly rest: Pose;
  /** Of the run, in radians; grows with the way. */
  stride: number;
}

export function createSquad(stage: Stage): Part {
  const { engine, seen, fixture } = stage;
  const dummy = mouldDummy();
  const skin = engine.addSkin(dummy);
  const looks = fixture.kits.map((kit) =>
    engine.addMaterial({ baseColor: linear(kit.shirt), roughness: 0.75 }),
  );
  const keeper = engine.addMaterial({ baseColor: linear("#39d26a"), roughness: 0.75 });
  const figures: Figure[] = [];
  const bodies: Character[] = [];
  for (let i = 0; i < PLAYERS; i++) {
    const rig = createRig(dummy.rest);
    const rest = standing(rig);
    figures.push({ rig, rest, pose: rest.slice(), stride: i });
    bodies.push(engine.addCharacter(skin, i % 11 ? looks[i < 11 ? 0 : 1]! : keeper));
  }
  const ball = createBall(stage);
  const root = new Float32Array(3);
  return {
    update() {
      const { floats, words, dt } = seen;
      ball.update();
      for (let i = 0; i < PLAYERS; i++) {
        const body = bodies[i]!;
        const f = Match.players + i * PLAYER_FLOATS;
        const w = Now.players + i * PLAYER_WORDS;
        body.visible = (words[w + About.flags]! & Flag.gone) === 0;
        if (!body.visible) continue;
        const figure = figures[i]!;
        const yaw = move(figure, floats, f, words, w, dt);
        for (let c = 0; c < 3; c++) root[c] = floats[f + c]!;
        apply(figure.rig, figure.pose, root, yaw);
        toMatrices(figure.rig, body.matrices);
      }
    },
  };
}
