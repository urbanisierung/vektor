/** How loud the city is, without Web Audio. */

/** What the camera sees. `height` is its distance in metres, `people` those in view; the rest is 0..1. */
export interface Scene {
  height: number;
  people: number;
  industry: number;
  green: number;
  water: number;
  traffic: number;
  night: number;
  rain: number;
}

/** Levels, 0..1. */
export interface Mix {
  birds: number;
  traffic: number;
  voices: number;
  industry: number;
  water: number;
  wind: number;
  rain: number;
  crickets: number;
}

export const createMix = (): Mix => ({
  birds: 0,
  traffic: 0,
  voices: 0,
  industry: 0,
  water: 0,
  wind: 0,
  rain: 0,
  crickets: 0,
});

/** NaN is `low`. */
const clamp = (v: number, low = 0, high = 1): number => (v > low ? (v < high ? v : high) : low);

/** 1 close by, a half at `half` metres. */
const near = (height: number, half: number): number => 1 / (1 + (height / half) ** 2);

/** Writes into `out`. */
export function mix(s: Scene, out: Mix): Mix {
  const height = clamp(s.height, 0, 100_000);
  const green = clamp(s.green);
  const night = clamp(s.night);
  const rain = clamp(s.rain);
  const day = 1 - night;
  const dry = 1 - 0.95 * rain;
  // Ten thousand in view are as loud as a crowd gets.
  const crowd = clamp(Math.log10(1 + clamp(s.people, 0, 1e7)) / 4);

  out.birds = (0.15 + 0.85 * green) * day * dry * near(height, 300);
  out.crickets = (0.2 + 0.8 * green) * night * (1 - rain) * near(height, 250);
  out.traffic = clamp(s.traffic) * (1 - 0.5 * night) * near(height, 600);
  out.voices = crowd * (1 - 0.7 * night) * (1 - 0.5 * rain) * near(height, 300);
  out.industry = clamp(s.industry) * (1 - 0.4 * night) * near(height, 550);
  out.water = clamp(s.water) * near(height, 450);
  out.wind = 0.08 + 0.92 * clamp((height - 150) / 2200);
  out.rain = rain * (0.5 + 0.5 * near(height, 900));
  return out;
}
