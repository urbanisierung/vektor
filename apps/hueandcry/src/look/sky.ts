/** The light of Palmouth at each hour, dry or wet. */
import type { Engine } from "@vektor/engine";
import { smooth } from "../core/chance";

/** Hour, colour of the sun, brightness of the sky, exposure. */
// prettier-ignore
const HOURS: readonly (readonly [number, number, number, number, number, number])[] = [
  [5, 1.4, 0.75, 0.5, 1.6, 1.5],
  [6, 3, 1.8, 1.1, 2.4, 1.35],
  [8, 3.3, 2.65, 1.95, 3, 1.1],
  [12, 3.4, 3.1, 2.65, 3.2, 1],
  [16, 3.4, 2.75, 1.95, 3.1, 1.04],
  [18.4, 3.3, 1.9, 0.95, 2.7, 1.16],
  [19.6, 2.7, 1.1, 0.5, 1.9, 1.35],
  [20.4, 0.7, 0.4, 0.5, 1.4, 1.65],
];
export interface Sky {
  /** 0 by day, 1 when lamps burn. */
  readonly lamps: number;
  update(hour: number, rain: number, wet: number): void;
}
export function createSky({ environment, lens }: Engine): Sky {
  let last = -1;
  let lamps = 0;
  const { sun, mist } = environment;
  environment.fogColor.fill(0);
  environment.wind = [2.2, 0.8];
  lens.saturation = 0.1;
  lens.contrast = 0.05;
  lens.shade = [-0.01, 0.0, 0.03];
  lens.lit = [0.03, 0.01, -0.02];
  return {
    get lamps() {
      return lamps;
    },
    update(hour, rain, wet) {
      environment.rain = rain;
      environment.wetness = wet;
      const step = Math.round(hour * 40) / 40;
      const grey = Math.round(rain * 10) / 10;
      const key = step * 100 + grey;
      // Every change paints the sky anew: now and then is enough.
      if (key === last) return;
      last = key;
      const night = Math.max(smooth(20.1, 21.2, step), 1 - smooth(4.4, 5.4, step));
      const down = step > 20.5 || step < 5;
      lamps = Math.max(
        smooth(18.7, 20, step),
        1 - smooth(5.4, 6.4, step),
        grey > 0.4 ? 0.5 * grey : 0,
      );
      if (down) {
        sun.direction[0] = -0.42;
        sun.direction[1] = 0.76;
        sun.direction[2] = 0.5;
      } else {
        // From the east over the south to the west, never so low that a street is nothing but shade.
        const share = (step - 5) / 15.5;
        const up = 0.3 + 0.5 * Math.sin(Math.PI * share);
        const way = Math.PI * (0.06 + 0.88 * share);
        const flat = Math.sqrt(1 - up * up);
        sun.direction[0] = Math.cos(way) * flat;
        sun.direction[1] = up;
        sun.direction[2] = Math.sin(way) * flat;
      }
      let i = 0;
      while (i < HOURS.length - 2 && HOURS[i + 1]![0] < step) i++;
      const [p, q] = [HOURS[i]!, HOURS[i + 1]!];
      const t = Math.min(1, Math.max(0, (step - p[0]) / (q[0] - p[0])));
      const dry = 1 - 0.78 * grey;
      for (let c = 0; c < 3; c++) sun.color[c] = down ? [0.6, 0.86, 1.4][c]! * night * (1 - 0.4 * grey) : (p[c + 1]! + (q[c + 1]! - p[c + 1]!) * t) * dry; // prettier-ignore
      // It alone fills the shade: `ambient` counts only where there is no sky.
      environment.sky = down
        ? 1.7 * (1 - 0.1 * grey)
        : (p[4] + (q[4] - p[4]) * t) * (1 - 0.35 * grey);
      environment.exposure = down
        ? 1.6 * (1 + 0.55 * grey)
        : (p[5] + (q[5] - p[5]) * t) * (1 - 0.1 * grey);
      environment.night = night;
      environment.lamps = lamps;
      environment.clouds = 0.25 + 0.7 * grey;
      environment.fogDensity = 0.0005 + 0.0016 * grey;
      mist.density = 0.0004 + 0.001 * grey;
      mist.height = 3;
      mist.depth = 12;
    },
  };
}
