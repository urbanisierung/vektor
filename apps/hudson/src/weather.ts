/**
 * Hour and weather. Everybody reads the one `Weather` of `game.ts`; only `play` changes it: `hour`, `day` and `pace`
 * directly, the sky with `turnTo`, and `settle` after a jump.
 * Directions: x east, y up, z south.
 */

import { HERE, type Place } from "./places";

export type SkyKind = "clear" | "scattered" | "overcast" | "fog" | "rain" | "snow";

/** What one kind of sky settles at. */
export interface Air {
  /** Share of the sky that low clouds cover, 0..1. */
  cover: number;
  /** Metres above the sea: where the low clouds begin and end. */
  base: number;
  top: number;
  /** Haze of the whole land per metre at sea level. */
  haze: number;
  /** Fog on the water and the low ground, 0..1; it lies up to about `fogTop` metres. */
  fog: number;
  fogTop: number;
  /** Falling, 0..1. */
  rain: number;
  snow: number;
  /** Metres per second at 10 m and at 1500 m, and the bearing in degrees it blows FROM. */
  breeze: number;
  gale: number;
  from: number;
}

export const SKIES: Readonly<Record<SkyKind, Readonly<Air>>> = {
  clear: {
    cover: 0.06,
    base: 1500,
    top: 1900,
    haze: 0.000035,
    fog: 0,
    fogTop: 60,
    rain: 0,
    snow: 0,
    breeze: 3,
    gale: 8,
    from: 310,
  },
  scattered: {
    cover: 0.36,
    base: 1150,
    top: 1900,
    haze: 0.00005,
    fog: 0,
    fogTop: 60,
    rain: 0,
    snow: 0,
    breeze: 4,
    gale: 10,
    from: 240,
  },
  overcast: {
    cover: 0.88,
    base: 850,
    top: 1500,
    haze: 0.00009,
    fog: 0,
    fogTop: 60,
    rain: 0,
    snow: 0,
    breeze: 6,
    gale: 15,
    from: 80,
  },
  fog: {
    cover: 0.12,
    base: 1500,
    top: 1900,
    haze: 0.00007,
    fog: 1,
    fogTop: 130,
    rain: 0,
    snow: 0,
    breeze: 1,
    gale: 5,
    from: 150,
  },
  rain: {
    cover: 0.96,
    base: 620,
    top: 1700,
    haze: 0.00022,
    fog: 0.08,
    fogTop: 90,
    rain: 0.75,
    snow: 0,
    breeze: 7,
    gale: 18,
    from: 100,
  },
  snow: {
    cover: 0.95,
    base: 650,
    top: 1500,
    haze: 0.0004,
    fog: 0.06,
    fogTop: 90,
    rain: 0,
    snow: 0.7,
    breeze: 5,
    gale: 14,
    from: 30,
  },
};

/** The sky over this place: clouds stand as high over a mountain valley as elsewhere over the sea, and fog fills it. */
export const skyOver = (
  sky: SkyKind,
  { lift = 0, valleys }: Pick<Place, "lift" | "valleys"> = HERE,
): Readonly<Air> => {
  const air = SKIES[sky];
  return {
    ...air,
    base: air.base + lift,
    top: air.top + lift,
    fogTop: valleys ?? air.fogTop,
  };
};

type Vector = [number, number, number];

export interface Weather extends Air {
  /** What the weather turns to or has reached, see `turnTo`. */
  sky: SkyKind;
  target: Readonly<Air>;
  /** Set: the clock of the city, 0..24, with its summer time. */
  hour: number;
  /** Set: day of the year 2026, 1..365. */
  day: number;
  /** Set: how much faster than a real clock the hour runs. 0 stands. */
  pace: number;

  /** 0..1: how wet streets and roofs are, and how much snow lies on them. They lag behind the sky. */
  wetness: number;
  lying: number;
  /** To the sun and to the moon, length 1; below the horizon `y` is negative. */
  readonly sun: Vector;
  readonly moon: Vector;
  /** Share of the moon that is lit, 0..1. */
  moonlit: number;
  /**
   * 0 by day, 1 at night: rises over some twenty minutes around sunset, sooner under dark clouds. A lamp with the
   * threshold `t` (its own fixed number in 0..1) burns while `lamps > t`.
   */
  lamps: number;
}

const RAD = Math.PI / 180;
/** The origin of the map. */
const LATITUDE = HERE.clock.latitude * RAD;
const LONGITUDE = HERE.clock.longitude;
/** Days from noon on 1 January 2000 (UTC) to the start of 1 January 2026. */
const DAYS_TO_2026 = 9496.5;
const KEYS = Object.keys(SKIES.clear) as (keyof Air)[];

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (low: number, high: number, v: number): number => {
  const t = clamp((v - low) / (high - low));
  return t * t * (3 - 2 * t);
};

/** From a place in the sky (radians along and off the ecliptic) to a direction over the city. */
function place(out: Vector, along: number, off: number, days: number): void {
  const tilt = 23.437 * RAD;
  const x = Math.cos(off) * Math.cos(along);
  const y = Math.cos(off) * Math.sin(along) * Math.cos(tilt) - Math.sin(off) * Math.sin(tilt);
  const up = Math.cos(off) * Math.sin(along) * Math.sin(tilt) + Math.sin(off) * Math.cos(tilt);
  // The stars' clock: which part of the sky stands in the south.
  const south = ((280.46062 + 360.98564737 * days + LONGITUDE) % 360) * RAD;
  const toSouth = x * Math.cos(south) + y * Math.sin(south);
  out[0] = y * Math.cos(south) - x * Math.sin(south);
  out[1] = toSouth * Math.cos(LATITUDE) + up * Math.sin(LATITUDE);
  out[2] = toSouth * Math.sin(LATITUDE) - up * Math.cos(LATITUDE);
}

/** Sun, moon and lamps for the hour. Good to a fifth of a degree for the sun and half a degree for the moon. */
export function heavens(weather: Weather): void {
  const { day, hour, sun, moon } = weather;
  const { behind, summer } = HERE.clock;
  const ahead = day >= summer[0] && day <= summer[1] ? 1 : 0;
  const days = DAYS_TO_2026 + day - 1 + (hour + behind - ahead) / 24;
  const g = (357.529 + 0.98560028 * days) * RAD;
  const sunAlong =
    (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  place(sun, sunAlong, 0, days);

  const mean = 218.316 + 13.176396 * days;
  const m = (134.963 + 13.064993 * days) * RAD;
  const f = (93.272 + 13.22935 * days) * RAD;
  const d = (297.85 + 12.190749 * days) * RAD;
  const moonAlong =
    (mean +
      6.289 * Math.sin(m) +
      1.274 * Math.sin(2 * d - m) +
      0.658 * Math.sin(2 * d) -
      0.186 * Math.sin(g)) *
    RAD;
  const moonOff = 5.128 * Math.sin(f) * RAD;
  place(moon, moonAlong, moonOff, days);
  weather.moonlit = (1 - Math.cos(moonAlong - sunAlong) * Math.cos(moonOff)) / 2;

  // From 1.5 degrees above the horizon to 2.5 below, which takes 20 minutes; dark clouds bring it forward.
  const dark = weather.cover * weather.cover * 0.05 + weather.rain * 0.03;
  weather.lamps = 1 - smooth(-0.044 + dark, 0.026 + dark, sun[1]);
}

/** From now on the weather changes to `sky`, within a minute or so. */
export function turnTo(weather: Weather, sky: SkyKind): void {
  weather.sky = sky;
  weather.target = skyOver(sky);
}

/** Puts the weather where it is turning to, at once. For a new game, a still, or a jump in the menu. */
export function settle(weather: Weather): void {
  const air = weather.target;
  for (const key of KEYS) weather[key] = air[key];
  weather.wetness = air.rain > 0 ? 1 : air.snow * 0.3;
  weather.lying = air.snow > 0 ? 0.85 : 0;
  heavens(weather);
}

const isSky = (name: string | null): name is SkyKind => name !== null && Object.hasOwn(SKIES, name);

const number = (params: URLSearchParams, key: string, low: number, high: number, or: number) => {
  const text = params.get(key);
  const value = text ? Number(text) : Number.NaN;
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : or;
};

/**
 * `?hour=17.5&day=280&sky=clear|scattered|overcast|fog|rain|snow&pace=60`, and any number of `Air`, such as `&cover=0.6&base=300`,
 * besides `&wetness=`, `&lying=`. Without them: late afternoon, 7 October, scattered clouds, the clock stands.
 */
export function createWeather(params: URLSearchParams): Weather {
  const name = params.get("sky");
  const sky = isSky(name) ? name : "scattered";
  const target: Air = { ...skyOver(sky) };
  for (const key of KEYS) target[key] = number(params, key, 0, 10_000, target[key]);
  const weather: Weather = {
    ...target,
    sky,
    target,
    hour: number(params, "hour", 0, 24, 16.75) % 24,
    day: Math.round(number(params, "day", 1, 365, 280)),
    pace: number(params, "pace", 0, 3600, 0),
    wetness: 0,
    lying: 0,
    sun: [0, 1, 0],
    moon: [0, -1, 0],
    moonlit: 0,
    lamps: 0,
  };
  settle(weather);
  weather.wetness = number(params, "wetness", 0, 1, weather.wetness);
  weather.lying = number(params, "lying", 0, 1, weather.lying);
  return weather;
}

const toward = (from: number, to: number, dt: number, seconds: number): number =>
  from + (to - from) * (1 - Math.exp(-dt / seconds));

/** Once per frame, before anybody reads. `dt` in seconds. */
export function advance(weather: Weather, dt: number): void {
  const air = weather.target;
  for (const key of KEYS) {
    // The short way round for the bearing.
    if (key === "from") {
      const turn = ((((air.from - weather.from) % 360) + 540) % 360) - 180;
      weather.from = (toward(weather.from, weather.from + turn, dt, 18) + 360) % 360;
    } else weather[key] = toward(weather[key], air[key], dt, 18);
  }
  weather.wetness =
    weather.rain > 0.05
      ? toward(weather.wetness, 1, dt, 25)
      : toward(weather.wetness, weather.lying * 0.3, dt, 120);
  weather.lying =
    weather.snow > 0.05
      ? toward(weather.lying, 0.85, dt, 60)
      : toward(weather.lying, 0, dt, weather.rain > 0.05 ? 60 : 600);
  weather.hour += (dt * weather.pace) / 3600;
  while (weather.hour >= 24) {
    weather.hour -= 24;
    weather.day = (weather.day % 365) + 1;
  }
  heavens(weather);
}

/** Where the wind blows TO at `y` metres above the sea, x and z in metres per second. Writes and returns `out`. */
export function windAt(weather: Weather, y: number, out: [number, number]): [number, number] {
  const aloft = Math.min(1, Math.log(Math.max(10, y) / 10) / Math.log(150));
  const speed = weather.breeze + (weather.gale - weather.breeze) * aloft;
  // High up it turns to the right, since the ground no longer brakes it.
  const bearing = (weather.from + 25 * aloft) * RAD;
  out[0] = -Math.sin(bearing) * speed;
  out[1] = Math.cos(bearing) * speed;
  return out;
}
