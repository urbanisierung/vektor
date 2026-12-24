/** Day, evening and night: sun, sky, and which lamps burn. */
import type { Rgb } from "@vektor/engine";
import type { Kit } from "../look/kit";

export type Hour = "day" | "evening" | "night";
interface Air {
  sun: Rgb;
  direction: Rgb;
  sky: number;
  ambient: Rgb;
  /** Of the lamps for the works, and of the glass ceiling. */
  lamps: number;
  glass: number;
}
const AIR: Readonly<Record<Hour, Air>> = {
  day: {
    sun: [3.5, 3.1, 2.5],
    direction: [-0.46, 0.74, 0.5],
    sky: 3.1,
    ambient: [0.012, 0.012, 0.013],
    lamps: 1,
    glass: 1,
  },
  evening: {
    sun: [2.6, 1.15, 0.42],
    direction: [-0.72, 0.2, 0.66],
    sky: 1.5,
    ambient: [0.012, 0.011, 0.014],
    lamps: 0.9,
    glass: 0.35,
  },
  night: {
    sun: [0.05, 0.07, 0.12],
    direction: [0.4, 0.7, 0.5],
    sky: 0.012,
    ambient: [0.004, 0.005, 0.009],
    lamps: 0,
    glass: 0.02,
  },
};

export interface Hours {
  readonly hour: Hour;
  set(hour: Hour): void;
  update(dt: number): void;
}

export function createHours(kit: Kit): Hours {
  const { environment } = kit.engine;
  let hour: Hour = "day";
  const apply = (): void => {
    const air = AIR[hour];
    const l = Math.hypot(...air.direction);
    for (let k = 0; k < 3; k++) {
      environment.sun.direction[k] = air.direction[k]! / l;
      environment.sun.color[k] = air.sun[k]!;
      environment.ambient[k] = air.ambient[k]!;
      environment.fogColor[k] = 0;
    }
    environment.sky = air.sky;
    environment.exposure = 1;
    environment.fogDensity = 0.0016;
    environment.rain = environment.wetness = 0;
    const level = { always: 1, glass: air.glass, day: air.lamps } as const;
    for (const lamp of kit.lamps) if (lamp.duty !== "self") kit.dim(lamp, level[lamp.duty]);
  };
  apply();
  return {
    get hour() {
      return hour;
    },
    set(next) {
      hour = next;
      apply();
    },
    update() {},
  };
}
