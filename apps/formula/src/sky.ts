import { Own, OWN_AT } from "@vektor/formula-wasm";
import type { Part, Stage } from "./part";

/** An evening in early summer. `?sun=20&from=250`: degrees up, and the bearing it comes from. */
export function createSky({ engine, sim, params }: Stage): Part {
  const { environment } = engine;
  const height = (Number(params.get("sun") ?? 17) * Math.PI) / 180;
  const bearing = (Number(params.get("from") ?? 285) * Math.PI) / 180;
  environment.sun.direction = [
    Math.sin(bearing) * Math.cos(height),
    Math.sin(height),
    -Math.cos(bearing) * Math.cos(height),
  ];
  const low = Math.min(1, height / 0.6);
  environment.sun.color = [3.9, 1.75 + 1.95 * low ** 0.7, 0.65 + 2.65 * low ** 0.75];
  environment.sky = 3;
  environment.clouds = 0.35;
  environment.fogColor = [0, 0, 0];
  environment.fogDensity = 0.00006;
  return {
    update() {
      const wet = sim.floats[OWN_AT + Own.wet]!;
      environment.wetness = wet;
      environment.rain = Math.max(0, wet - 0.3) / 0.7;
    },
  };
}
