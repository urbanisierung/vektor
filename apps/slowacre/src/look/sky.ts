/** The light of each country at each hour, and its weather. */
import type { Engine } from "@vektor/engine";
import type { Place, Weather } from "../core/goods";
import { smooth } from "./noise";

interface Air {
  /** Tint of the sun, against the others'. */
  sun: readonly [number, number, number];
  haze: number;
  mist: number;
  height: number;
  depth: number;
  clouds: number;
  exposure: number;
}
const AIR: Readonly<Record<Place, Air>> = {
  marsh: { sun: [1, 0.97, 0.88], haze: 0.0004, mist: 0.003, height: 2, depth: 6, clouds: 0.38, exposure: 1 }, // prettier-ignore
  birch: { sun: [1.03, 0.95, 0.8], haze: 0.00042, mist: 0.0012, height: 14, depth: 14, clouds: 0.35, exposure: 1.02 }, // prettier-ignore
  canyon: { sun: [1.08, 0.94, 0.78], haze: 0.00036, mist: 0, height: 0, depth: 10, clouds: 0.1, exposure: 0.94 }, // prettier-ignore
  snow: { sun: [0.96, 0.98, 1.02], haze: 0.00055, mist: 0.0008, height: 50, depth: 40, clouds: 0.34, exposure: 1 }, // prettier-ignore
  lake: { sun: [1, 0.86, 0.84], haze: 0.0006, mist: 0.007, height: 1, depth: 5, clouds: 0.3, exposure: 1.05 }, // prettier-ignore
  coast: { sun: [1.02, 0.99, 0.9], haze: 0.00026, mist: 0.0006, height: 4, depth: 12, clouds: 0.38, exposure: 1 }, // prettier-ignore
};
/** By hour: sun, brightness. Between them it is mixed. */
const HOURS: readonly (readonly [
  hour: number,
  r: number,
  g: number,
  b: number,
  exposure: number,
])[] = [
  [5, 1.6, 0.8, 0.45, 1.5],
  [6, 3, 1.85, 1.1, 1.42],
  [8, 3.2, 2.6, 1.95, 1.14],
  [12, 3.2, 3, 2.7, 0.98],
  [16, 3.2, 2.7, 2.05, 1],
  [18.4, 3.1, 1.95, 1.08, 1.16],
  [19.8, 2.8, 1.15, 0.45, 1.4],
  [20.6, 0.9, 0.36, 0.22, 1.85],
];
const RISE = 4.4;
const SET = 20.4;
/** One picks the other up where it is dark enough. */
const DARK = 21;

export interface Sky {
  /** 0 by day, 1 when lamps burn. */
  readonly lamps: number;
  update(place: Place, weather: Weather, hour: number, day: number): void;
}
export function createSky({ environment }: Engine): Sky {
  let last = "";
  const { sun, mist } = environment;
  environment.fogColor.fill(0);
  let lamps = 0;
  return {
    get lamps() {
      return lamps;
    },
    update(place, weather, hour, day) {
      // Every change paints the sky anew: a few times a second is enough.
      const step = Math.round(hour * 90) / 90;
      const key = `${place}${weather}${step}${day}`;
      if (key === last) return;
      last = key;
      const a = AIR[place];
      const share = (step - RISE) / (SET - RISE);
      const high = Math.sin(Math.PI * share);
      const night = smooth(SET + 0.25, DARK + 0.4, step);
      const down = step > SET + 0.3;
      if (down) {
        sun.direction[0] = -0.45;
        sun.direction[1] = 0.62;
        sun.direction[2] = 0.64;
      } else {
        const way = -1.75 + 3.5 * share + day * 0.4;
        const up = 0.02 + 0.86 * high;
        const flat = Math.sqrt(1 - up * up);
        sun.direction[0] = -Math.sin(way) * flat;
        sun.direction[1] = up;
        sun.direction[2] = Math.cos(way) * flat;
      }
      let i = 0;
      while (i < HOURS.length - 2 && HOURS[i + 1]![0] < step) i++;
      const [p, q] = [HOURS[i]!, HOURS[i + 1]!];
      const t = Math.min(1, Math.max(0, (step - p[0]) / (q[0] - p[0])));
      const grey = weather === "rain" ? 0.34 : weather === "mist" ? 0.62 : 1;
      for (let c = 0; c < 3; c++)
        sun.color[c] = down
          ? [0.95, 1.2, 1.75][c]! * night
          : (p[c + 1]! + (q[c + 1]! - p[c + 1]!) * t) * a.sun[c]! * grey;
      environment.night = down ? night : 0;
      environment.sky = down ? 0.3 : 3.2 * (weather === "rain" ? 0.8 : 1);
      lamps = Math.max(smooth(18.6, 20, step), smooth(6.6, 5.8, step), weather === "rain" ? 0.4 : 0, place === "lake" ? 0.35 : 0); // prettier-ignore
      environment.lamps = lamps;
      environment.exposure = (p[4] + (q[4] - p[4]) * t) * a.exposure * (down ? 1.05 : 1);
      const early = 1 + 1.6 * smooth(9, 6, step);
      environment.fogDensity = a.haze * (weather === "mist" ? 3.4 : weather === "rain" ? 2.2 : 1) * (0.8 + 0.2 * early); // prettier-ignore
      mist.density = a.mist * early * (weather === "mist" ? 2.4 : 1);
      mist.height = a.height;
      mist.depth = a.depth;
      environment.clouds = weather === "rain" ? 0.92 : weather === "mist" ? 0.7 : a.clouds;
      environment.drift[0] = day * 2300;
      environment.drift[1] = day * 900;
      // In the snow it is snow, which the effects of the game let fall.
      environment.rain = weather === "rain" && place !== "snow" ? 0.6 : 0;
      environment.wetness = environment.rain ? 0.7 : 0;
      environment.wind[0] = weather === "rain" ? 5 : 2.4;
      environment.wind[1] = 1.4;
    },
  };
}
