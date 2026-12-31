/** The light of the hour: blue night, rose dawn, gold day. */
import type { Engine } from "@vektor/engine";
import type { Air } from "./set";

const { max, min, sin, cos, hypot, round } = Math;
const clamp = (v: number): number => max(0, min(1, v));
const smooth = (a: number, b: number, v: number): number => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Minute at which the sun is on the edge of the land. */
export const SUNRISE = 19;
/** The sky is baked anew whenever the light changes: four times a minute is often enough. */
const STEPS = 4;

export interface Day {
  /** 1 while lamps count, less by day. */
  lamps: number;
  night: number;
  /** 0 all is frozen, 1 all is wet. */
  melt: number;
  /** Light on what is behind her, so that she stands out: cold by night, rose, then gold. */
  wash: [number, number, number];
  update(minute: number, air: Air, now?: boolean): void;
}
export function createDay(engine: Engine): Day {
  const { environment } = engine;
  environment.rain = 0;
  environment.clouds = 0.22;
  let was = -1;
  const day: Day = {
    lamps: 1,
    night: 1,
    melt: 0,
    wash: [0, 0, 0],
    update(minute, air, now = false) {
      const m = round(minute * STEPS) / STEPS;
      if (m === was && !now) return;
      was = m;
      const { side } = air;
      const night = 1 - smooth(12, 24, m);
      const moon = 1 - smooth(13, SUNRISE - 0.5, m);
      const up = max(0, m - SUNRISE);
      const sun = smooth(SUNRISE - 0.5, SUNRISE + 5, m);
      // Between moon and sun there is only the sky.
      const between = smooth(12, 18, m) * (1 - smooth(22, 30, m));
      if (moon > 0) {
        // High and a little ahead, so that ice has an edge of light.
        const [x, y, z] = side > 0 ? [0.42, 0.72, 0.55] : [0.36, 0.5, -0.78];
        const l = hypot(x, y, z);
        environment.sun = { direction: [x / l, y / l, z / l], color: [0.34 * moon * air.sun, 0.62 * moon * air.sun, 1.25 * moon * air.sun] }; // prettier-ignore
      } else {
        const high = 0.05 + (up / 41) * 0.72;
        const turn = side > 0 ? 0.85 - up * 0.006 : 2.25 + up * 0.004;
        const day1 = smooth(SUNRISE + 4, 52, m);
        const k = 5.2 * sun * air.sun;
        environment.sun = {
          direction: [-sin(turn) * cos(high), sin(high), cos(turn) * cos(high)],
          color: [k * 1.05, k * (0.42 + 0.4 * day1), k * (0.24 + 0.42 * day1)],
        };
      }
      environment.night = night;
      environment.sky =
        0.3 * night + 0.5 * between + 0.42 * smooth(12, 22, m) + 0.75 * smooth(22, 48, m);
      day.night = night;
      day.lamps = 0.34 + 0.66 * (1 - smooth(18, 38, m));
      environment.lamps = 0.06 + 0.94 * night;
      const { haze } = air;
      const ambient = air.ambient * (1 + 1.5 * between);
      const rose = smooth(12, 22, m) * (1 - smooth(28, 44, m));
      const gold = smooth(28, 48, m);
      const wash = 2.6 * night + 3 * rose + 1.4 * gold + 2.2 * between;
      day.wash[0] = wash * (0.42 + 0.9 * rose + 0.6 * gold);
      day.wash[1] = wash * (0.85 - 0.3 * rose - 0.05 * gold);
      day.wash[2] = wash * (1.35 - 0.6 * rose - 0.85 * gold);
      day.melt = environment.wetness = smooth(16, 46, m);
      environment.ambient = [
        ambient * (1.0 + 0.55 * rose + 0.5 * gold),
        ambient * (1.7 - 0.35 * rose - 0.1 * gold),
        ambient * (3.4 - 1.5 * rose - 1.7 * gold),
      ];
      environment.fogColor = [
        haze[0] * (0.7 + 1.9 * rose + 1.8 * gold),
        haze[1] * (0.8 + 0.5 * rose + 1.1 * gold),
        haze[2] * (1 + 0.1 * rose + 0.1 * gold),
      ];
      environment.fogDensity = air.fog * (1 + 0.2 * rose - 0.3 * gold);
      environment.exposure = 0.95 + 0.5 * night + 0.8 * between * (1 - 0.5 * night);
      engine.lens.shade = [-0.012 * night + 0.012 * rose, -0.002, 0.03 * night];
      engine.lens.lit = [0.03 * rose + 0.025 * gold, 0.008 * gold, -0.012 * gold];
      engine.lens.contrast = 0.05 + 0.17 * (1 - night);
      engine.lens.saturation = 0.08 + 0.08 * (1 - night);
    },
  };
  return day;
}
