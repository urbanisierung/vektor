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
import { hourAt, hourOf } from "./hours";

/** Holds a player with arms out, whatever he does, and the ball. */
const BODY = 1.2;
const BALL = 0.2;

export function createLight(stage: Stage): Part {
  const { engine, fixture, seen } = stage;
  const { environment, lens } = engine;
  const home = groundOf(fixture.home);
  /** The hour whose lamps burn, and the one whose sun shines: that one stands still while a half is played. */
  let lampHour = fixture.hour;
  let half = 0;
  // Those who will need them before the end have them from the start.
  const later = Math.max(
    hourOf(fixture.hour + 2, fixture.sky).lamps,
    hourOf(fixture.hour, fixture.sky).lamps,
  );
  const floods = engine.setFloods(floodsOf(home, later > 0));
  if (!isLean(engine.context.quality.tier)) {
    const reach = home.radius - 4;
    engine.setLightVolume({
      min: [-reach, 0, -reach],
      max: [reach, Math.min(home.top, 42), reach],
    });
  }
  const sky = (hour: number): void => {
    const look = hourOf(hour, fixture.sky);
    Object.assign(environment, look.environment);
    environment.sun.direction = [...look.sun.direction];
    environment.sun.color = [...look.sun.color];
    lens.shade = look.shade as Rgb;
    lens.lit = look.lit as Rgb;
    lens.contrast = look.contrast;
    lens.saturation = look.saturation;
  };
  let burn = 0;
  const lamps = (hour: number): void => {
    lampHour = hour;
    const look = hourOf(hour, fixture.sky);
    burn = look.lamps;
    floods.haze = look.haze;
    floods.glare = look.glare;
    floods.glow = look.glow;
    floods.snow = look.snow;
    floods.cold = look.cold;
  };
  sky(fixture.hour);
  lamps(fixture.hour);
  floods.power.fill(burn);
  if (PLAYERS + 1 > MAX_CASTERS) throw new RangeError("too many on the pitch");

  return {
    update(dt) {
      const { floats, words } = seen;
      // A replay shows the past, in today's light.
      if (!seen.replay) {
        const now = words[Now.half]!;
        const hour = hourAt(fixture.hour, now, floats[Match.clock]!);
        if (now !== half) {
          half = now;
          sky(hour);
        }
        // Once a minute of the match.
        if (Math.abs(hour - lampHour) > 1 / 60) lamps(hour);
      }
      const { power } = floods;
      for (let i = 0; i < power.length; i++) power[i]! += (burn - power[i]!) * Math.min(1, dt);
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
