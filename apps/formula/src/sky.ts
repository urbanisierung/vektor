/** Light and air: `Stage.mood` says which hour, the race's weather draws the clouds over it. */
import type { Rgb } from "@vektor/engine";
import { Own, OWN_AT } from "@vektor/formula-wasm";
import type { MoodName, Part, Stage } from "./part";
import { coverOf, planTunnel } from "./road/tunnel";
import { hour } from "./views";

interface Hour {
  /** Degrees above the horizon, and the bearing the light comes from. */
  up: number;
  from: number;
  sun: Rgb;
  sky: number;
  clouds: number;
  /** Per metre, over the whole land. */
  haze: number;
  /** In the valley: per metre, how high above the start line it lies, and how it thins above. */
  mist: { density: number; height: number; depth: number };
  exposure: number;
  /** How much of the lamps burns. */
  lamps: number;
  /** 0..1: stars. The sun may then stand under the horizon, for the last of the dusk; it gives no light, and rain brings it none. */
  night?: number;
}

export const HOURS: Readonly<Record<MoodName, Hour>> = {
  // Shortly after seven in June: long shadows, the far ranges in blue layers.
  evening: {
    up: 13,
    from: 283,
    sun: [4.6, 3.1, 1.85],
    sky: 3.7,
    clouds: 0.36,
    haze: 0.000055,
    mist: { density: 0.0002, height: -10, depth: 60 },
    exposure: 1.25,
    lamps: 0,
  },
  noon: {
    up: 58,
    from: 195,
    sun: [3.5, 3.3, 3],
    sky: 3.7,
    clouds: 0.42,
    haze: 0.00003,
    mist: { density: 0, height: 0, depth: 40 },
    exposure: 1,
    lamps: 0,
  },
  // Half past six: the Mur's valley lies full of fog, the woods stand out of it.
  mist: {
    up: 11,
    from: 78,
    sun: [3.3, 2.35, 1.5],
    sky: 2.6,
    clouds: 0.15,
    haze: 0.00009,
    mist: { density: 0.0042, height: -2, depth: 22 },
    exposure: 1,
    lamps: 0.2,
  },
  overcast: {
    up: 42,
    from: 215,
    sun: [0.55, 0.56, 0.58],
    sky: 2.4,
    clouds: 1,
    haze: 0.0001,
    mist: { density: 0.0001, height: 20, depth: 90 },
    exposure: 1,
    lamps: 0.3,
  },
  dusk: {
    up: 3.2,
    from: 305,
    sun: [2.6, 1, 0.36],
    sky: 5,
    clouds: 0.3,
    haze: 0.00008,
    mist: { density: 0.0012, height: -14, depth: 25 },
    exposure: 1.9,
    lamps: 1,
  },
  rain: {
    up: 38,
    from: 220,
    sun: [0.22, 0.23, 0.25],
    sky: 1.7,
    clouds: 1,
    haze: 0.00028,
    mist: { density: 0.0011, height: 30, depth: 110 },
    exposure: 1,
    lamps: 0.7,
  },
};

export type Hours = Partial<Record<MoodName, Partial<Hour>>>;

/** Steps between an hour and the same under rain clouds: each one bakes the sky anew. */
const STEPS = 12;
/** Seconds in which clouds come or go completely. */
const DRAWN = 45;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Share of the rain clouds, 0..1, that belongs to the weather now and in two minutes. */
export const cloudy = (rain: number, soon: number): number =>
  Math.min(1, Math.max(rain * 4, Math.min(0.75, soon * 2)));

/** `?mood=mist`; `?sun=20&from=250` move the light. */
export function createSky({ engine, sim, params, mood, still, circuit, road }: Stage): Part {
  const { environment } = engine;
  const asked = params.get("mood") as MoodName | null;
  if (asked && asked in HOURS) mood.name = asked;
  const [up, from] = ["sun", "from"].map((key) => {
    const value = params.get(key);
    return value === null ? null : Number(value);
  });
  const hours = { ...HOURS };
  for (const name of Object.keys(HOURS) as MoodName[])
    hours[name] = { ...HOURS[name], ...circuit.look?.hours?.[name] };
  const covered = circuit.tunnel && coverOf(planTunnel(road, circuit.tunnel));
  let share = -1;
  let shown = "";
  let last = -1;

  const set = (step: number): void => {
    const [now, wet] = [hours[mood.name], hours.rain];
    const t = step / STEPS;
    const high = ((up ?? now.up) * Math.PI) / 180;
    const bearing = ((from ?? now.from) * Math.PI) / 180;
    const { sun } = environment;
    sun.direction[0] = Math.sin(bearing) * Math.cos(high);
    sun.direction[1] = Math.sin(high);
    sun.direction[2] = -Math.cos(bearing) * Math.cos(high);
    // Clouds take the sun long before they fill the sky.
    const veiled = Math.min(1, t * 1.6);
    const night = now.night ?? 0;
    for (let c = 0; c < 3; c++)
      sun.color[c] = night ? now.sun[c]! : mix(now.sun[c]!, wet.sun[c]!, veiled);
    environment.night = night;
    environment.sky = mix(now.sky, Math.min(now.sky, wet.sky), t);
    environment.clouds = mix(now.clouds, 1, t);
    environment.fogDensity = mix(now.haze, wet.haze, t);
    environment.mist.density = mix(now.mist.density, wet.mist.density, t);
    environment.mist.height = mix(now.mist.height, wet.mist.height, t);
    environment.mist.depth = mix(now.mist.depth, wet.mist.depth, t);
    environment.exposure = now.exposure;
    environment.lamps = mood.lamps = Math.max(now.lamps, mix(0, wet.lamps, t));
  };
  environment.sun.racing = true;
  environment.fogColor = [0, 0, 0];
  environment.wind = [...(circuit.look?.wind ?? ([2.2, 0.9] as const))];

  return {
    update(dt) {
      if (still && hour.name && hour.name in HOURS) mood.name = hour.name;
      const { floats } = sim;
      const wet = floats[OWN_AT + Own.wet]!;
      const rain = floats[OWN_AT + Own.rain]!;
      const wanted = cloudy(rain, floats[OWN_AT + Own.forecast]!);
      if (share < 0 || still) share = wanted;
      else share += Math.min(dt / DRAWN, Math.max(-dt / DRAWN, wanted - share));
      const step = Math.round(share * STEPS);
      if (shown !== mood.name || step !== last) {
        shown = mood.name;
        last = step;
        set(step);
      }
      environment.wetness = wet;
      const [x, y, z] = engine.camera.position;
      environment.rain = covered ? rain * (1 - covered(x!, y!, z!)) : rain;
    },
  };
}
