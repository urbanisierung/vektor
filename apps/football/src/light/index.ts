/** Sun, floodlights, sky and weather over the stadium, by the fixture's hour and sky. */
import { isLean, MAX_CASTERS, type Rgb } from "@vektor/engine";
import {
  About,
  Flag,
  Match,
  Now,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  PLAYERS,
} from "@vektor/football-wasm";
import type { Part, Stage } from "../part";
import { groundOf } from "../stadium/ground";
import { floodsOf } from "./banks";
import { hourOf } from "./hours";

/** Holds a player with arms out, whatever he does, and the ball. */
const BODY = 1.2;
const BALL = 0.2;

export function createLight(stage: Stage): Part {
  const { engine, fixture, seen } = stage;
  const { environment, lens } = engine;
  const home = groundOf(fixture.home);
  const look = hourOf(fixture.hour, fixture.sky);
  const floods = engine.setFloods(floodsOf(home, look.lamps > 0));
  if (!isLean(engine.context.quality.tier)) {
    const reach = home.radius - 4;
    engine.setLightVolume({
      min: [-reach, 0, -reach],
      max: [reach, Math.min(home.top, 42), reach],
    });
  }
  Object.assign(environment, look.environment);
  environment.sun.direction = [...look.sun.direction];
  environment.sun.color = [...look.sun.color];
  floods.power.fill(look.lamps);
  floods.haze = look.haze;
  floods.glare = look.glare;
  floods.glow = look.glow;
  floods.snow = look.snow;
  lens.shade = look.shade as Rgb;
  lens.lit = look.lit as Rgb;
  lens.contrast = look.contrast;
  lens.saturation = look.saturation;
  if (PLAYERS + 1 > MAX_CASTERS) throw new RangeError("too many on the pitch");

  return {
    update() {
      const { floats, words } = seen;
      const { casters } = floods;
      for (let i = 0; i < PLAYERS; i++) {
        const f = Match.players + i * PLAYER_FLOATS;
        const gone = (words[Now.players + i * PLAYER_WORDS + About.flags]! & Flag.gone) !== 0;
        const at = i * 4;
        casters[at] = floats[f]!;
        casters[at + 1] = floats[f + 1]! + 0.95;
        casters[at + 2] = floats[f + 2]!;
        casters[at + 3] = gone ? 0 : BODY;
      }
      const at = PLAYERS * 4;
      casters[at] = floats[Match.pos]!;
      casters[at + 1] = floats[Match.pos + 1]!;
      casters[at + 2] = floats[Match.pos + 2]!;
      casters[at + 3] = BALL;
    },
  };
}
