/** The numbers of the sound, without Web Audio: what is heard how loud and how high, and the tune. */
import type { Hearing } from "../play/api";

/** Levels are 0..1, frequencies and cuts are hertz. */
export interface Mix {
  engine: number;
  engineHz: number;
  engineCut: number;
  slap: number;
  slapHz: number;
  wind: number;
  windHz: number;
  flaps: number;
  wheels: number;
  water: number;
  stall: number;
  /** The airframe in gusts, on grass, in the buffet before a stall. */
  rattle: number;
  /** What a touch-down is this frame: the tyres' chirp, the thump of the legs, the splash of the floats. */
  chirp: number;
  thump: number;
  splash: number;
  scrape: number;
  rain: number;
  hum: number;
  sirens: number;
  bells: number;
  gulls: number;
  horns: number;
  train: number;
}

export const createMix = (): Mix => ({
  engine: 0,
  engineHz: 0,
  engineCut: 0,
  slap: 0,
  slapHz: 0,
  wind: 0,
  windHz: 0,
  flaps: 0,
  wheels: 0,
  water: 0,
  stall: 0,
  rattle: 0,
  chirp: 0,
  thump: 0,
  splash: 0,
  scrape: 0,
  rain: 0,
  hum: 0,
  sirens: 0,
  bells: 0,
  gulls: 0,
  horns: 0,
  train: 0,
});

const clamp = (v: number, low = 0, high = 1): number =>
  v > low ? (v < high ? v : high) : v <= low ? low : 0;
const finite = (v: number): number => (Number.isFinite(v) ? v : 0);

/** 1 on the ground, a half at `half` metres. */
const below = (height: number, half: number): number => 1 / (1 + (height / half) ** 2);
/** 1 on the ground, silent from `top` metres. */
const under = (height: number, top: number): number => clamp(1 - height / top);

/** Writes into `out`. `flaps` is where the flaps were a frame ago. */
export function mix(h: Hearing, flaps: number, out: Mix): Mix {
  const wasp = h.aircraft === "wasp";
  const turns = clamp(finite(h.turns), 0, 80);
  const power = clamp(finite(h.power));
  const speed = clamp(finite(h.airspeed), 0, 120);
  const height = clamp(finite(h.height), 0, 20_000);
  const rain = clamp(finite(h.rain));
  const distance = clamp(finite(h.distance), 0, 10_000);
  /** Doppler: only what is heard from outside. */
  const shift = h.inside ? 1 : 340 / (340 + clamp(finite(h.closing), -120, 120));
  const near = h.inside ? 1 : 30 / Math.max(30, distance);
  const running = clamp(turns / (wasp ? 3 : 8));

  // Four cylinders fire twice a turn; the Wasp's engine is geared far above its rotor.
  out.engineHz = turns * (wasp ? 14 : 2) * shift;
  out.engine = running * (0.35 + 0.65 * power) * near * (wasp ? 0.45 : 1) * (h.inside ? 0.8 : 1);
  out.engineCut = h.inside ? 450 + 350 * power : (1500 + 4500 * power) * (0.25 + 0.75 * near);
  out.slapHz = wasp ? turns * 3 * shift : 0;
  out.slap = wasp ? running * (0.5 + 0.5 * power) * near * (h.inside ? 0.6 : 1) : 0;

  out.wind = clamp((speed / 75) ** 2) * (h.inside ? 0.45 : near);
  out.windHz = 250 + 9 * speed;
  const dt = finite(h.dt);
  const moved = dt > 0 ? Math.abs(finite(h.flaps) - finite(flaps)) / dt : 0;
  out.flaps = moved > 0.01 ? near : 0;
  const rolls = h.aircraft === "kite" && h.onGround && !h.onWater;
  out.wheels = rolls ? clamp(speed / 30) * near : 0;
  out.water = h.aircraft === "heron" && h.onWater ? (0.15 + 0.85 * clamp(speed / 25)) * near : 0;
  const flying = !h.onGround && !h.onWater && speed > 8;
  out.stall = !wasp && flying && finite(h.attack) > 0.24 ? 1 : 0;
  const shake = clamp(finite(h.shake));
  // Gusts are heard in the wind, too.
  out.wind = clamp(out.wind * (1 + 0.8 * shake));
  out.rattle = clamp((shake - 0.04) * 1.4) * (h.inside ? 1 : 0.35 * near);
  // A soft one is still heard, and a hard one is no crash.
  const touch = clamp(finite(h.touch), 0, 5);
  const felt = touch > 0 ? clamp(0.25 + touch / 3.5) * (h.inside ? 0.8 : near) : 0;
  out.chirp = h.aircraft === "kite" && !h.onWater ? felt * clamp(speed / 22) : 0;
  out.thump = h.onWater ? 0.4 * felt : felt;
  out.splash = h.onWater ? felt * clamp(0.3 + speed / 35) : 0;
  out.scrape = clamp(finite(h.scrape) / 15) * (h.inside ? 0.8 : near);
  out.rain = rain * (h.inside ? 1 : 0.4);

  const cabin = h.inside ? 0.4 : 1;
  // No city is heard over a mountain, and no gull in a forest.
  const town = clamp(finite(h.town));
  const coast = clamp(finite(h.coast));
  out.hum = cabin * (0.15 + 0.85 * below(height, 400)) * (0.1 + 0.9 * town);
  out.sirens = h.sleepless ? cabin * under(height, 900) * town : 0;
  out.bells = h.sleepless ? 0 : cabin * under(height, 500) * town;
  out.gulls = cabin * under(height, 120) * coast;
  out.horns = cabin * under(height, 700) * coast;
  out.train = cabin * under(height, 350) * town;
  return out;
}

/** Seconds of one beat of the evening tune. */
export const BEAT = 1;
/** Semitones above E flat 3. */
export const hertz = (semitones: number): number => 155.56 * 2 ** (semitones / 12);

export interface Bar {
  chord: readonly [number, number, number, number];
  /** One entry a beat; null holds what rang before. */
  melody: readonly (number | null)[];
}

const _ = null;

/** Our own slow tune, over the river at dusk. */
export const BARS: readonly Bar[] = [
  { chord: [0, 7, 11, 16], melody: [23, _, _, 19, _, 16, _, _] },
  { chord: [-3, 4, 7, 12], melody: [_, 19, _, 21, _, _, 16, _] },
  { chord: [5, 9, 12, 16], melody: [24, _, 21, _, _, 17, _, _] },
  { chord: [2, 9, 12, 17], melody: [_, 21, _, _, 19, _, _, _] },
  { chord: [4, 7, 11, 14], melody: [23, _, _, 26, _, 23, _, _] },
  { chord: [-3, 4, 7, 11], melody: [_, 19, _, _, 16, _, 12, _] },
  { chord: [-7, 0, 4, 9], melody: [14, _, _, 16, _, _, _, _] },
  { chord: [-5, 2, 5, 9], melody: [_, _, 17, _, 14, _, 11, _] },
];

/** A desktop keeps its music in the menu; a phone falls silent when paused. */
export const masterLevel = (volume: number, paused: boolean, phone: boolean): number =>
  phone && paused ? 0 : volume;
