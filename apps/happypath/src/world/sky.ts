/** The hour and the weather of each world. */
import type { Engine } from "@vektor/engine";

export interface Mood {
  /** Where the sun stands: from north by east, and over the horizon, in degrees. */
  sun: readonly [number, number];
  color: [number, number, number];
  sky: number;
  exposure: number;
  haze: number;
  mist: number;
  clouds: number;
  /** 0 by day, 1 when the lanterns burn. */
  lamps: number;
  night: number;
  /** What a metre of the water lets through. */
  water: readonly [number, number, number];
  lit: [number, number, number];
  saturation: number;
}
const MORNING: Mood = {
  sun: [118, 27],
  color: [4.6, 3.7, 2.7],
  sky: 3.5,
  exposure: 1.05,
  haze: 0.0011,
  mist: 0.006,
  clouds: 0.3,
  lamps: 0,
  night: 0,
  water: [0.52, 0.8, 0.76],
  lit: [0.03, 0.01, -0.02],
  saturation: 0.12,
};
const NOON: Mood = {
  ...MORNING,
  sun: [205, 52],
  color: [4.4, 4.1, 3.5],
  sky: 3.8,
  exposure: 0.98,
  haze: 0.0006,
  mist: 0.001,
  clouds: 0.38,
  water: [0.5, 0.86, 0.84],
  lit: [0.01, 0.01, 0],
  saturation: 0.16,
};
const GOLD: Mood = {
  ...MORNING,
  sun: [232, 24],
  color: [5.2, 3.7, 2.2],
  sky: 3.5,
  exposure: 1.05,
  haze: 0.0009,
  mist: 0.004,
  clouds: 0.42,
  lamps: 0.5,
  lit: [0.05, 0.01, -0.04],
};
const DUSK: Mood = {
  ...MORNING,
  sun: [285, 6],
  color: [3.4, 1.7, 0.95],
  sky: 1.7,
  exposure: 1.1,
  haze: 0.002,
  mist: 0.008,
  clouds: 0.5,
  lamps: 1,
  water: [0.4, 0.66, 0.7],
  lit: [0.04, 0, -0.02],
};
const NIGHT: Mood = {
  ...MORNING,
  sun: [150, 40],
  color: [1.5, 2, 2.9],
  sky: 0.55,
  exposure: 1.2,
  haze: 0.0012,
  mist: 0.008,
  clouds: 0.2,
  lamps: 1,
  night: 1,
  water: [0.4, 0.66, 0.72],
  lit: [0, 0, 0.02],
  saturation: 0.1,
};
export const MOODS: Readonly<Record<string, Mood>> = {
  ministry: GOLD,
  letter: MORNING,
  dog: NOON,
  pension: { ...MORNING, sun: [230, 24], haze: 0.003, mist: 0.016, clouds: 0.55 },
  tape: DUSK,
  house: NIGHT,
  own: NOON,
};

export function setSky({ environment, lens }: Engine, mood: Mood): void {
  const [round, up] = mood.sun.map((d) => (d * Math.PI) / 180) as [number, number];
  environment.sun.direction = [
    Math.sin(round) * Math.cos(up),
    Math.sin(up),
    -Math.cos(round) * Math.cos(up),
  ];
  environment.sun.color = [...mood.color];
  environment.sky = mood.sky;
  environment.night = mood.night;
  environment.lamps = mood.lamps;
  environment.exposure = mood.exposure;
  environment.fogColor = [0, 0, 0];
  environment.fogDensity = mood.haze;
  environment.mist = { density: mood.mist, height: 1.4, depth: 5 };
  environment.clouds = mood.clouds;
  environment.drift[0] = 1500;
  environment.drift[1] = 700;
  environment.wind = [1.9, 0.8];
  environment.rain = environment.wetness = 0;
  lens.lit = mood.lit;
  lens.saturation = mood.saturation;
  lens.contrast = 0.06;
}
