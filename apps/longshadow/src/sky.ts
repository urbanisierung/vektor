import type { Engine } from "@vektor/engine";
import { Hour, LIGHT_AT, Light, World } from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "./game";

/** At midnight the light comes from here. */
const MOON = [-0.35, 0.72, 0.6] as const;

/** One hour's light and air; between two hours all of it is mixed. */
interface Air {
  /** Of the sun, or of the moon at midnight. */
  color: readonly [number, number, number];
  /** Brightness of the sky. */
  sky: number;
  exposure: number;
  /** Per metre, over the whole land. */
  haze: number;
  /** Lies on the lake (28 m) and the low ground: per metre, up to a height, thinning over so many metres. */
  mist: number;
  height: number;
  depth: number;
  clouds: number;
  /** Kilometres that the clouds have come: they move only while the sun does. */
  drift: number;
}

/** In the order of `Hour`. */
export const AIRS: readonly Air[] = [
  // Twenty to five on a summer's afternoon, warm and clear.
  {
    color: [3.2, 2.5, 1.75],
    sky: 3.2,
    exposure: 1,
    haze: 0.00028,
    mist: 0.0012,
    height: 30,
    depth: 10,
    clouds: 0.35,
    drift: 0,
  },
  // Six: red light over a valley full of mist.
  {
    color: [2.9, 1.5, 0.72],
    sky: 3.2,
    exposure: 1.1,
    haze: 0.0005,
    mist: 0.011,
    height: 36,
    depth: 16,
    clouds: 0.22,
    drift: -3.1,
  },
  // Nine: fresh, small clouds, the last mist over the water.
  {
    color: [3.1, 2.7, 2.2],
    sky: 3.2,
    exposure: 1,
    haze: 0.00026,
    mist: 0.0025,
    height: 29,
    depth: 7,
    clouds: 0.42,
    drift: -1.6,
  },
  // Noon: hard light, the farthest view.
  {
    color: [3.2, 3.05, 2.8],
    sky: 3.2,
    exposure: 0.95,
    haze: 0.00017,
    mist: 0,
    height: 28,
    depth: 6,
    clouds: 0.3,
    drift: -0.7,
  },
  // Dusk: embers, blue shade.
  {
    color: [2.9, 1.15, 0.42],
    sky: 3.2,
    exposure: 1.3,
    haze: 0.00042,
    mist: 0.003,
    height: 31,
    depth: 10,
    clouds: 0.46,
    drift: 1.1,
  },
  // Midnight: the moon.
  {
    color: [0.62, 0.8, 1.2],
    sky: 0.12,
    exposure: 1,
    haze: 0.0003,
    mist: 0.004,
    height: 31,
    depth: 12,
    clouds: 0.1,
    drift: 2.6,
  },
];

/** The air stands in Corrie Wood: middle, ground, reach. */
const WOOD = { x: -560, z: -480, y: 88, reach: 330, mist: 0.007, depth: 14 };

const smooth = (low: number, high: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/** Sun, moon, haze and clouds follow the hour. */
export function createSky(engine: Engine, sim: Sim): Part {
  const { environment, camera } = engine;
  const { sun, mist } = environment;
  environment.fogColor.fill(0);
  environment.wetness = 0;
  environment.rain = 0;
  return {
    update() {
      const { floats, words } = sim;
      const a = AIRS[words[World.from]!] ?? AIRS[0]!;
      const b = AIRS[words[World.to]!] ?? a;
      const t = smooth(0, 1, floats[LIGHT_AT + Light.turned]!);
      const mix = (key: Exclude<keyof Air, "color">): number => a[key] + (b[key] - a[key]) * t;
      const height = floats[LIGHT_AT + 1]!;
      // Below the horizon the moon takes over, at a moment when neither gives light.
      const midnight = (words[World.to] === Hour.midnight ? b : a) === AIRS[Hour.midnight];
      const night = midnight && height < 0;
      environment.night = night ? smooth(0, -0.3, height) : 0;
      const up = night ? environment.night : smooth(-0.02, 0.07, height);
      const from = night ? AIRS[Hour.midnight]! : a === AIRS[Hour.midnight] ? b : a;
      const to = night || b === AIRS[Hour.midnight] ? from : b;
      for (let c = 0; c < 3; c++) {
        sun.direction[c] = night ? MOON[c]! : floats[LIGHT_AT + c]!;
        sun.color[c] = (from.color[c]! + (to.color[c]! - from.color[c]!) * t) * up;
      }
      environment.sky = night
        ? AIRS[Hour.midnight]!.sky
        : Math.max(3.2 * smooth(-0.12, 0, height), AIRS[Hour.midnight]!.sky);
      environment.exposure = mix("exposure");
      environment.fogDensity = mix("haze");
      environment.clouds = mix("clouds");
      environment.drift[0] = mix("drift") * 1000;
      environment.drift[1] = mix("drift") * 400;
      const [x = 0, , z = 0] = camera.position;
      const wood = 1 - smooth(0.6, 1, Math.hypot(x - WOOD.x, z - WOOD.z) / WOOD.reach);
      mist.density = mix("mist") + (WOOD.mist - mix("mist")) * wood;
      mist.height = mix("height") + (WOOD.y - mix("height")) * wood;
      mist.depth = mix("depth") + (WOOD.depth - mix("depth")) * wood;
    },
  };
}
