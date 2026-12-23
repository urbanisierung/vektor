import type { Engine } from "@vektor/engine";
import type { Part } from "./game";

/** `?sun=30&from=230`: degrees above the horizon, and the compass bearing it stands in. */
export function createSky(engine: Engine, params: URLSearchParams): Part {
  const { environment } = engine;
  const height = (Number(params.get("sun") ?? 24) * Math.PI) / 180;
  const bearing = (Number(params.get("from") ?? 235) * Math.PI) / 180;
  const day = Math.min(1, Math.max(0, height / 0.12));
  const low = Math.min(1, Math.max(0, height / 0.6));
  environment.sun.direction = [
    Math.sin(bearing) * Math.cos(height),
    Math.sin(height),
    -Math.cos(bearing) * Math.cos(height),
  ];
  environment.sun.color = [3.2 * day, (1.9 + 1.1 * low) * day, (0.9 + 1.7 * low) * day];
  environment.sky = 0.12 + 3.1 * day;
  environment.fogColor.fill(0);
  environment.fogDensity = 0.00006;
  environment.wetness = 0;
  environment.rain = 0;
  environment.clouds = 0.35;
  environment.lamps = 1 - Math.min(1, Math.max(0, (Math.sin(height) + 0.02) / 0.14));
  return { update() {} };
}
