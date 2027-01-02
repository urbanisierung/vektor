/** The sea's clock: how high it comes and how far it goes on every day, all of it known beforehand. */
import { ease } from "./chance";

/** Steps a second. */
export const HZ = 60;
/** Steps of a day, from dawn to dawn. */
export const DAY = 420 * HZ;
/** Parts of the day. */
export const EBB = [0.03, 0.27] as const;
export const FLOW = [0.44, 0.62] as const;
export const DUSK = 0.64;
export const RISE = [0.64, 0.81] as const;
export const FALL = [0.87, 0.995] as const;

export type Weather = "clear" | "haze" | "rain" | "storm";
export interface Tide {
  /** Layers above and below the mean. */
  high: number;
  low: number;
  spring: boolean;
  weather: Weather;
}
const HIGHS = [2, 3, 4, 6, 4, 5, 6, 8, 5, 6, 8, 10] as const;
const LOWS = [2, 2, 3, 5, 3, 4, 5, 7, 4, 5, 6, 8] as const;
export const GREAT: Tide = { high: 12, low: 9, spring: true, weather: "storm" };
const SKIES: readonly Weather[] = ["clear", "clear", "haze", "clear", "rain", "clear", "clear", "storm", "haze", "clear", "rain", "clear"]; // prettier-ignore

/** Day 1 is the first. After the twelfth the sea keeps to the last four. `great`: the day of the great spring tide. */
export function tideOf(day: number, great = 0): Tide {
  if (day === great) return GREAT;
  const i = day <= 12 ? Math.max(0, day - 1) : 8 + ((day - 13) % 4);
  return { high: HIGHS[i]!, low: LOWS[i]!, spring: day % 4 === 0, weather: SKIES[(day - 1) % 12]! };
}
/** Layers over the mean at a part of the day, 0 dawn. */
export function level({ high, low }: Tide, part: number): number {
  if (part < FLOW[1]) return -low * (ease(...EBB, part) - ease(...FLOW, part));
  return high * (ease(...RISE, part) - ease(...FALL, part));
}
/** The next day with a spring tide from `day` on. */
export const nextSpring = (day: number): number => day + ((4 - (day % 4)) % 4);
/** 0 by day, 1 at night, soft at dusk and dawn. */
export const nightAt = (part: number): number =>
  ease(0.63, 0.7, part) * (1 - ease(0.955, 0.999, part));
