/** Tells the sim of the air and the hour, now and then. */
import type { Pilot } from "@vektor/hudson-wasm";
import { type Weather, windAt } from "../weather";

/** Seconds between two tellings. */
const EVERY = 0.5;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));

export function createAir(
  pilot: Pick<Pilot, "wind" | "hour" | "real">,
  weather: Weather,
  real: () => boolean,
  /** The wind of a lesson instead of the city's: writes it to `out` and returns its gusts, or null. */
  lesson: (out: [number, number]) => number | null = () => null,
) {
  const wind: [number, number] = [0, 0];
  let wait = 0;
  const tell = (): void => {
    windAt(weather, 300, wind);
    const gusts = clamp((weather.gale - 5) / 15);
    // Warm roofs under a high sun, less under cloud.
    const thermals = 0.35 * clamp(weather.sun[1]) * (1 - 0.7 * weather.cover);
    const taught = lesson(wind);
    if (taught !== null) pilot.wind(wind[0], wind[1], taught, 0);
    else pilot.wind(wind[0], wind[1], gusts, thermals);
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
