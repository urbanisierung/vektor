import { isLean, type Air, type Engine } from "@vektor/engine";
import type { Part } from "./game";
import { type Weather, windAt } from "./weather";

const smooth = (low: number, high: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/** Light and air follow the hour and the weather. `?sun=30&from=230` puts the sun by hand: degrees up, and its bearing. */
export function createSky(engine: Engine, weather: Weather, params: URLSearchParams): Part {
  const { environment } = engine;
  const { sun, wind, drift } = environment;
  const aloft: [number, number] = [0, 0];
  const painted = isLean(engine.context.quality.tier);
  // Before the first frame: it decides what the engine makes.
  const air: Air = {
    hazeDepth: 1200,
    cover: 0,
    base: 1000,
    top: 2000,
    fog: 0,
    fogTop: 60,
    snow: 0,
    lying: 0,
    glow: 0,
  };
  environment.air = air;
  environment.fogColor.fill(0);
  if (params.has("sun") || params.has("from")) {
    const height = (Number(params.get("sun") ?? 24) * Math.PI) / 180;
    const bearing = (Number(params.get("from") ?? 235) * Math.PI) / 180;
    weather.sun[0] = Math.sin(bearing) * Math.cos(height);
    weather.sun[1] = Math.sin(height);
    weather.sun[2] = -Math.cos(bearing) * Math.cos(height);
    weather.lamps = 1 - Math.min(1, Math.max(0, (Math.sin(height) + 0.02) / 0.14));
  }
  const part = {
    update(dt: number) {
      const height = weather.sun[1];
      // Sun and moon trade places at -6 degrees, when neither gives light.
      const night = smooth(-0.105, -0.21, height);
      const light = night > 0 ? weather.moon : weather.sun;
      for (let c = 0; c < 3; c++) sun.direction[c] = light[c]!;
      // Where clouds stand in space, they throw their own shade.
      const veil = painted ? 1 - 0.97 * smooth(0.55, 0.95, weather.cover) : 1;
      if (night > 0) {
        const up = night * veil * smooth(0, 0.12, light[1]) * (0.1 + 0.9 * weather.moonlit);
        sun.color[0] = 0.1 * up;
        sun.color[1] = 0.13 * up;
        sun.color[2] = 0.2 * up;
      } else {
        const up = smooth(-0.015, 0.1, height) * veil;
        const low = Math.min(1, Math.max(0, height / 0.6));
        sun.color[0] = 3.9 * up;
        sun.color[1] = (1.75 + 1.95 * low ** 0.7) * up;
        sun.color[2] = (0.65 + 2.65 * low ** 0.75) * up;
      }
      environment.night = night;
      // The eye follows into the dusk: the sky after sunset is brighter to it than it is.
      const dusk = Math.exp(Math.min(4.2, Math.max(0, (0.05 - height) / 0.045)));
      environment.sky = Math.max(
        0.03,
        (3.2 - 0.45 * smooth(0, 0.12, height)) *
          dusk *
          smooth(-0.21, -0.07, height) *
          (0.45 + 0.55 * veil) *
          // White ground lights the clouds from below.
          (1 + 0.9 * weather.lying),
      );
      environment.clouds = 0.45;
      environment.lamps = weather.lamps;
      environment.wetness = weather.wetness;
      environment.rain = weather.rain;
      environment.fogDensity = weather.haze;
      air.cover = weather.cover;
      air.base = weather.base;
      air.top = weather.top;
      air.fog = weather.fog;
      air.fogTop = weather.fogTop;
      air.snow = weather.snow;
      air.lying = weather.lying;
      air.glow = smooth(0.02, -0.16, height);
      windAt(weather, 10, wind);
      // Painted clouds stand still: every metre would bake the sky again.
      if (!painted) {
        windAt(weather, weather.base, aloft);
        drift[0] += aloft[0] * dt;
        drift[1] += aloft[1] * dt;
      }
    },
  };
  part.update(0);
  return part;
}
