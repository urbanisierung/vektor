/** Sun, sky and weather over the stadium. Now without floodlights; workstream `light` owns this file. */
import type { Part, Stage } from "./part";

export function createLight({ engine, fixture }: Stage): Part {
  const { environment } = engine;
  // Down in the west at 20:30, evening light from 17:00 on.
  const height = Math.max(0.05, Math.sin(((20.5 - fixture.hour) / 14) * Math.PI));
  const bearing = 2.2 + (fixture.hour - 15) * 0.22;
  const flat = Math.sqrt(1 - height * height);
  environment.sun.direction = [Math.sin(bearing) * flat, height, -Math.cos(bearing) * flat];
  const low = Math.min(1, height / 0.6);
  environment.sun.color = [3.6, 2.1 + 1.3 * low, 1 + 1.9 * low];
  environment.sky = 3.2;
  environment.fogDensity = 0.0004;
  environment.wetness = fixture.sky === "rain" ? 1 : 0;
  environment.rain = fixture.sky === "rain" ? 0.7 : 0;
  return { update() {} };
}
