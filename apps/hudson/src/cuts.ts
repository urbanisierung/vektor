import type { Engine } from "@vektor/engine";
import type { Weather } from "./weather";

/** Metres, hours and shares of the sky that no flight and no weather makes within one frame. */
const FAR = 120;
const LONG = 0.05;
const MUCH = 0.04;

/**
 * Tells the lens when a frame shows another place, hour or sky at once. Without it the picture before shines through the
 * new one for half a second, as a grid: a picture that is enlarged keeps what it knew of most of its pixels.
 */
export function createCuts(
  {
    camera,
    lens,
  }: { camera: Pick<Engine["camera"], "position">; lens: Pick<Engine["lens"], "cut"> },
  weather: Pick<Weather, "hour" | "cover" | "fog">,
): { update(): void } {
  const was = new Float32Array(camera.position);
  let { hour, cover, fog } = weather;
  return {
    update() {
      const at = camera.position;
      const later = Math.abs(weather.hour - hour);
      if (
        Math.hypot(at[0]! - was[0]!, at[1]! - was[1]!, at[2]! - was[2]!) > FAR ||
        Math.min(later, 24 - later) > LONG ||
        Math.abs(weather.cover - cover) > MUCH ||
        Math.abs(weather.fog - fog) > MUCH
      )
        lens.cut = true;
      was.set(at);
      ({ hour, cover, fog } = weather);
    },
  };
}
