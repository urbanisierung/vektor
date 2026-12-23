import type { Engine } from "@vektor/engine";
import { Hour, LIGHT_AT, World } from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "./game";

/** At midnight the light comes from here. */
const MOON = [-0.35, 0.72, 0.6] as const;

/** Sun, moon and haze follow the hour. */
export function createSky(engine: Engine, sim: Sim): Part {
  const { environment } = engine;
  const { sun } = environment;
  environment.exposure = 1;
  environment.fogColor.fill(0);
  environment.fogDensity = 0.0012;
  environment.wetness = 0;
  environment.rain = 0;
  return {
    update() {
      const { floats, words } = sim;
      const height = floats[LIGHT_AT + 1]!;
      const night = words[World.to] === Hour.midnight && height < 0;
      environment.night = night ? 1 : 0;
      for (let c = 0; c < 3; c++) sun.direction[c] = night ? MOON[c]! : floats[LIGHT_AT + c]!;
      // Low light is weaker and redder. The numbers are a first guess.
      const high = Math.min(1, Math.max(0, height / 0.5));
      const up = Math.min(1, Math.max(0, (height + 0.02) / 0.08));
      sun.color[0] = night ? 0.012 : 3 * up;
      sun.color[1] = night ? 0.016 : (1.9 + 0.95 * high) * up;
      sun.color[2] = night ? 0.024 : (1 + 1.6 * high) * up;
      environment.sky = night ? 0.012 : 3.2;
    },
  };
}
