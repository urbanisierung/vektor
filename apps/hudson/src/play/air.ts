/** Tells the sim of the air and the hour, now and then, and the pilot what the wind does. */
import type { Pilot } from "@vektor/hudson-wasm";
import { type Weather, windAt } from "../weather";
import type { Units } from "./api";
import { speedIn } from "./display";

/** Seconds between two tellings. */
const EVERY = 0.5;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** How much of the sky's wind, gusts and warm air one wants: `Settings.air`. */
export const AIRS = [
  { share: 0, name: "Still", about: "No wind at all. For a first flight, or for photographs." },
  { share: 0.4, name: "Gentle", about: "A light wind and hardly a bump, whatever the sky says." },
  {
    share: 1,
    name: "As the sky is",
    about:
      "Wind along the slopes lifts you or pushes you down, warm air rises over fields and towns, clouds are bumpy inside.",
  },
  {
    share: 1.4,
    name: "Rough",
    about: "More wind than the sky lets on. Landings across it are real work.",
  },
] as const;
/** The one of them that is closest. */
export const airOf = (share: number): (typeof AIRS)[number] =>
  AIRS.reduce((best, a) => (Math.abs(a.share - share) < Math.abs(best.share - share) ? a : best));

const FROM = [
  "north",
  "north-east",
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
];
const wind: [number, number] = [0, 0];

/** The gusts of a sky for a share, 0..1. */
const gustsOf = (weather: Weather, share: number): number =>
  clamp(((weather.gale - 5) / 15) * share);

/** "Wind 8 kt from the south-west, light bumps": 300 m over the sea. */
export function airText(weather: Weather, share: number, units: Units): string {
  windAt(weather, 300, wind);
  const speed = speedIn(Math.hypot(wind[0], wind[1]) * share, units);
  if (speed < 1) return "The air stands still.";
  const from = Math.round(((Math.atan2(-wind[0], wind[1]) * 180) / Math.PI + 360) / 45) % 8;
  const gusts = gustsOf(weather, share);
  const bumps =
    gusts < 0.12 ? "smooth" : gusts < 0.35 ? "light bumps" : gusts < 0.7 ? "bumpy" : "rough";
  return `Wind ${speed} ${units === "aviation" ? "kt" : "km/h"} from the ${FROM[from]}, ${bumps}.`;
}

export function createAir(
  pilot: Pick<Pilot, "wind" | "hour" | "real" | "clouds">,
  weather: Weather,
  real: () => boolean,
  /** How much of the sky's wind there is, 0 none, 1 all of it. */
  share: () => number = () => 1,
  /** The wind of a lesson instead of the city's: writes it to `out` and returns its gusts, or null. */
  lesson: (out: [number, number]) => number | null = () => null,
) {
  let wait = 0;
  const tell = (): void => {
    windAt(weather, 300, wind);
    const taught = lesson(wind);
    if (taught !== null) {
      // What the lesson is about and nothing else: no warm air, no bumps in a cloud.
      pilot.wind(wind[0], wind[1], taught, 0);
      pilot.clouds(weather.base, weather.top, 0);
    } else {
      const s = share();
      // Warm ground under a high sun, less under cloud.
      const thermals = clamp(0.95 * clamp(weather.sun[1]) * (1 - 0.7 * weather.cover) * s);
      pilot.wind(wind[0] * s, wind[1] * s, gustsOf(weather, s), thermals);
      pilot.clouds(weather.base, weather.top, weather.cover);
    }
    pilot.hour(weather.hour);
    wait = EVERY;
  };
  return {
    /** Everything, as after `sim.solo` or a change of the controls. */
    say(): void {
      pilot.real(real());
      tell();
    },
    /** Once per frame. */
    update(dt: number): void {
      if ((wait -= dt) <= 0) tell();
    },
  };
}
