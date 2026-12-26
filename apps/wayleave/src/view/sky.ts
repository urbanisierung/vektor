/**
 * Light and air follow the hour, the season and the weather.
 * `?hour=17.5` holds the hour, `?day=200` sets the calendar, `?sky=clear|scattered|overcast|fog|rain|snow` the weather,
 * `?sun=40&from=200` puts the sun by hand: degrees up, and its bearing.
 */
import { isLean, type Air } from "@vektor/engine";
import { Stat } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import {
  atHome,
  calendar,
  hash,
  LIGHT_DAY,
  type Season,
  SKIES,
  type SkyKind,
  smooth,
  spellAt,
  type Spell,
  sunAt,
  YEAR,
} from "./weather";

/** What the other parts of the picture read, and what the game may set. */
export interface Sky extends Part {
  /** 0..24, runs a day in 20 minutes unless held. */
  readonly hour: number;
  readonly season: Season;
  /** 0..360 from the first of April. */
  readonly yearDay: number;
  readonly kind: SkyKind;
  /** 0 by day, 1 when lamps burn. A lamp with the threshold t burns while `lamps > t`. */
  readonly lamps: number;
  /** 0..1: how much snow lies. */
  readonly lying: number;
  readonly sun: readonly number[];
  /** Holds the light at an hour; null lets it run. */
  hold(hour: number | null): void;
  /** Weather of a scenario; null goes back to the calendar's. */
  force(kind: SkyKind | null): void;
}

const KEYS = Object.keys(SKIES.clear) as (keyof Spell)[];

const toward = (from: number, to: number, dt: number, seconds: number): number =>
  from + (to - from) * (1 - Math.exp(-dt / seconds));

const number = (params: URLSearchParams, key: string): number | null => {
  const text = params.get(key);
  const value = text ? Number(text) : Number.NaN;
  return Number.isFinite(value) ? value : null;
};

export function createSky({ engine, city, params, still }: Setup): Sky {
  const { environment } = engine;
  const { sun, wind, drift } = environment;
  const painted = isLean(engine.context.quality.tier);
  // Before the first frame: it decides what the engine makes.
  const air: Air = {
    hazeDepth: 1200,
    cover: 0,
    base: 1500,
    top: 2100,
    fog: 0,
    fogTop: 60,
    snow: 0,
    lying: 0,
    glow: 0,
  };
  environment.air = air;
  environment.fogColor.fill(0);

  // The map's own number, out of its land: no word of the sim's is needed for it.
  const heights = city.heights();
  let seed = 1;
  for (let i = 0; i < heights.length; i += 4099) seed = (Math.imul(seed, 31) + heights[i]! * 8) | 0;
  seed = Math.floor(hash(seed, 1) * 0x7fffffff);

  let held = number(params, "hour");
  // A still shows late morning; a game starts early enough to see the evening come.
  let hour = held ?? (still ? 11 : 9);
  const fixedDay = number(params, "day");
  const named = params.get("sky");
  let forced: SkyKind | null =
    named !== null && Object.hasOwn(SKIES, named) ? (named as SkyKind) : null;
  const byHand = params.has("sun") || params.has("from");
  const manual = [
    ((number(params, "sun") ?? 38) * Math.PI) / 180,
    ((number(params, "from") ?? 215) * Math.PI) / 180,
  ] as const;

  // The sim counts from the first of January, the seasons from the first of April.
  const day = (): number => fixedDay ?? Math.floor(city.stats[Stat.day] ?? 0) - YEAR / 4;
  let now = calendar(day());
  let shown = day();
  let kind = forced ?? spellAt(seed, shown);
  const spell: Spell = { ...SKIES[kind] };
  let lying = now.lying;
  let wetness = spell.rain > 0 ? 1 : lying * 0.3;
  let lamps = 0;
  const towards: [number, number, number] = [0, 1, 0];

  const light = (dt: number): void => {
    if (held === null && !still) hour = (hour + (dt * 24) / LIGHT_DAY) % 24;
    if (byHand) {
      const [up, from] = manual;
      towards[0] = Math.sin(from) * Math.cos(up);
      towards[1] = Math.sin(up);
      towards[2] = -Math.cos(from) * Math.cos(up);
    } else sunAt(towards, hour, now.solarDay);
    const height = towards[1];
    const night = smooth(-0.02, -0.14, height);
    // A player must read the city in any weather: an overcast noon stays bright.
    const veil = painted ? 1 - 0.55 * smooth(0.55, 0.95, spell.cover) : 1;
    if (night > 0) {
      // A moon high in the south east, so that night is never black.
      sun.direction[0] = 0.45;
      sun.direction[1] = 0.7;
      sun.direction[2] = 0.55;
      const up = night * veil;
      sun.color[0] = 0.22 * up;
      sun.color[1] = 0.3 * up;
      sun.color[2] = 0.46 * up;
    } else {
      sun.direction[0] = towards[0];
      sun.direction[1] = towards[1];
      sun.direction[2] = towards[2];
      const up = smooth(-0.015, 0.1, height) * veil;
      const low = Math.min(1, Math.max(0, height / 0.6));
      sun.color[0] = 3.5 * up;
      sun.color[1] = (1.55 + 1.6 * low ** 0.7) * up;
      sun.color[2] = (0.6 + 2.05 * low ** 0.75) * up;
    }
    environment.night = night;
    // Shade never goes black: a little light from all sides at dusk, at night and under rain.
    const low = 1 - smooth(0, 0.25, height);
    const grey = smooth(0.55, 0.95, spell.cover);
    // The eye opens only part of the way: under a grey sky the land would stay dim.
    // A low sun leaves the land black to the meter: the eye opens further.
    const evening = smooth(0.18, 0.02, height) * smooth(-0.03, 0.03, height) * (1 - night);
    environment.exposure = (1 + 1.3 * grey * (1 - night)) * (1 + 2.2 * evening);
    const { ambient } = environment;
    // By day a cool fill from the sky, against the warm sun: no black shade.
    ambient[0] = 0.1 * low + (0.05 + 0.17 * grey) * (1 - low);
    ambient[1] = 0.11 * low + (0.07 + 0.16 * grey) * (1 - low);
    ambient[2] = 0.15 * low + (0.11 + 0.14 * grey) * (1 - low);
    // The eye follows into the dusk: blue hour is brighter to it than it is.
    const dusk = Math.exp(Math.min(0.9, Math.max(0, (0.05 - height) / 0.045)));
    environment.sky = Math.max(
      0.045,
      (3.2 - 0.45 * smooth(0, 0.12, height)) *
        dusk *
        smooth(-0.21, -0.07, height) *
        (0.75 + 0.25 * veil) *
        (1 + 0.7 * lying),
    );
    const dark = spell.cover * spell.cover * 0.05 + spell.rain * 0.03;
    lamps = 1 - smooth(-0.044 + dark, 0.06 + dark, height);
    environment.lamps = lamps * atHome(hour);
    air.glow = smooth(0.02, -0.16, height);
  };

  const part: Sky = {
    get hour() {
      return hour;
    },
    get season() {
      return now.season;
    },
    get yearDay() {
      return now.yearDay;
    },
    get kind() {
      return kind;
    },
    get lamps() {
      return lamps;
    },
    get lying() {
      return lying;
    },
    sun: towards,
    hold(at) {
      held = at;
      if (at !== null) hour = at;
    },
    force(to) {
      forced = to;
    },
    update(dt) {
      const today = day();
      if (today !== shown) {
        shown = today;
        now = calendar(today);
      }
      kind = forced ?? spellAt(seed, shown);
      const target = SKIES[kind];
      // Morning haze, until the sun is well up.
      const morning = 1 + 1.6 * smooth(4, 6, hour) * (1 - smooth(8, 11, hour));
      for (let k = 0; k < KEYS.length; k++) {
        const key = KEYS[k]!;
        spell[key] = toward(spell[key], target[key], dt, 14);
      }
      lying = toward(lying, now.lying, dt, 6);
      wetness =
        spell.rain > 0.05 ? toward(wetness, 1, dt, 12) : toward(wetness, lying * 0.3, dt, 40);
      light(dt);
      environment.clouds = 0.45;
      environment.wetness = wetness;
      environment.rain = spell.rain;
      environment.fogDensity = spell.haze * 1.7 * morning;
      // A closed sheet would shade the whole land: gaps are left even in rain.
      air.cover = Math.min(0.68, spell.cover);
      air.base = spell.base;
      air.top = spell.top;
      air.fog = spell.fog;
      air.fogTop = spell.fogTop;
      air.snow = spell.snow;
      air.lying = lying;
      wind[0] = spell.breeze;
      wind[1] = spell.breeze * 0.4;
      // Painted clouds stand still: every metre would bake the sky again.
      if (!painted) {
        drift[0] += spell.breeze * 2 * dt;
        drift[1] += spell.breeze * 0.8 * dt;
      }
    },
  };
  part.update(0, 0);
  return part;
}
