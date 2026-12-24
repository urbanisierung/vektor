/** What the light is like at an hour under a sky: numbers only, so that a test can look at them. */
import type { Environment } from "@vektor/engine";
import type { Sky } from "../fixture";

type Three = readonly [number, number, number];
export interface Look {
  sun: { direction: Three; color: Three };
  /** Power of the floodlights, 0..1. */
  lamps: number;
  haze: number;
  glare: number;
  glow: number;
  snow: number;
  /** 1: breath shows. */
  cold: number;
  shade: Three;
  lit: Three;
  contrast: number;
  saturation: number;
  environment: Partial<Omit<Environment, "sun">>;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mix3 = (a: Three, b: Three, t: number): Three => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const ramp = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Late spring: the sun stands highest at 13:30 and sets at 20:30 behind the far left corner. */
const NOON = 13.5;
const SUNSET = 20.5;
const HIGHEST = 0.9;

/** Sine of the sun's height. */
export const sunHeight = (hour: number): number =>
  Math.sin(HIGHEST * Math.cos(((hour - NOON) / (SUNSET - NOON)) * (Math.PI / 2)));

const COVER: Readonly<Record<Sky, number>> = {
  clear: 0.18,
  clouds: 0.62,
  rain: 0.95,
  snow: 0.95,
  fog: 0.9,
};
/** What gets through to the pitch as sunlight. */
const THROUGH: Readonly<Record<Sky, number>> = { clear: 1, clouds: 0.8, rain: 0, snow: 0, fog: 0 };
/** Lost per metre. A ball at the far side is some 110 m from the gantry. */
const AIR: Readonly<Record<Sky, number>> = {
  clear: 0.0002,
  clouds: 0.0004,
  rain: 0.0012,
  snow: 0.0016,
  fog: 0.0065,
};

/** The hour at a moment of the match: `clock` as on the display, seconds; a quarter of an hour's rest between the halves. */
export const hourAt = (kickOff: number, half: number, clock: number): number =>
  Math.min(23.9, kickOff + clock / 3600 + (half > 0 ? 0.25 : 0));

export function hourOf(hour: number, sky: Sky): Look {
  const height = sunHeight(hour);
  const dark = ramp(20.2, 21.6, hour);
  const low = 1 - ramp(0.05, 0.5, height);
  const y = Math.max(height, 0.035);
  // From over the main stand at noon round to the far left.
  const bearing = 0.5 + (hour - NOON) * 0.26;
  const flat = Math.sqrt(1 - y * y);
  const up = ramp(-0.01, 0.05, height) * THROUGH[sky];
  const color = mix3([3.4, 3.15, 2.8], [3.5, 1.9, 0.8], low);
  // Clubs switch them on before they are needed; bad weather makes that earlier.
  const early = sky === "clear" || sky === "clouds" ? 0 : 1.6;
  const lamps = ramp(18.6 - early, 20.4 - early, hour);
  const wet = sky === "rain" ? 1 : 0;
  return {
    sun: {
      direction: [-Math.sin(bearing) * flat, y, Math.cos(bearing) * flat],
      color: [color[0] * up, color[1] * up, color[2] * up],
    },
    lamps,
    haze: mix(0.08, 0.6, AIR[sky] / AIR.fog) * lamps,
    glare: mix(0.15, 1, Math.max(dark, ramp(19.5, 21, hour))) * lamps,
    // Behind the lamps of a ground the sky of a city is nearly black.
    glow: 0.12 * dark,
    snow: sky === "snow" ? 0.8 : 0,
    // Snow, fog, and clear late evenings.
    cold: sky === "snow" || sky === "fog" || (sky === "clear" && hour > 21.4) ? 1 : 0,
    shade: dark > 0.5 ? [-0.03, 0, 0.05] : mix3([0, 0, 0], [0.04, -0.01, -0.03], low),
    lit: mix3([0, 0, 0], [0.04, 0.0, -0.05], low * (1 - dark)),
    contrast: mix(0.04, 0.14, dark),
    saturation: 0,
    environment: {
      sky: mix(3.2, 0.9, dark),
      night: dark,
      lamps,
      clouds: COVER[sky],
      ambient: [mix(0.02, 0.04, dark), mix(0.024, 0.045, dark), mix(0.03, 0.055, dark)],
      fogDensity: AIR[sky],
      fogColor: [0, 0, 0],
      exposure: mix(1, 0.9, dark),
      wetness: wet,
      rain: sky === "rain" ? 0.7 : 0,
      wind: [1.6, 0.7],
    },
  };
}
