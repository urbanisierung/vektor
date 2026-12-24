/**
 * The last sequence. The story says which beat plays; this moves the light, lets the slope go and holds the camera:
 * from the top of the Needle as through a glass, for Tam sees it all from there, then down on the road. Nobody is ever
 * shown being hit: there is dust, and then who walks out of it.
 */
import { type Camera, type Engine, ParticleKind } from "@vektor/engine";
import {
  CommandKind,
  EastLook,
  Flag,
  HELD_STRIDE,
  Hour,
  Thing,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Story } from "../../story";

export type Beat = NonNullable<Story["beat"]>;

interface Shot {
  eye: V3;
  at: V3;
  /** Vertical, radians. */
  fov: number;
  /** Where eye and aim drift to in `long` seconds. */
  to?: { eye?: V3; at?: V3; fov?: number };
  long?: number;
}

/** The open east of the hall, and points of the valley seen from there. */
const TOP: V3 = [8.6, 217.4, -3];
/**
 * What she sees from up there, as through a glass. A long lens would show the coarse far picture of the land, so the
 * camera goes `by` of the way instead and keeps the frame.
 */
const glass = (at: V3, to: V3, fov: number, by: number, long: number, end = fov): Shot => ({
  eye: [0, 1, 2].map((c) => TOP[c]! + (at[c]! - TOP[c]!) * by) as unknown as V3,
  at,
  fov: fov / (1 - by),
  to: { at: to, fov: end / (1 - by) },
  long,
});
const SHOTS: Readonly<Record<Beat, Shot>> = {
  strike: {
    eye: [0.6, 217.1, 4.2],
    at: [4.9, 218.4, 0],
    fov: 0.8,
    to: { eye: [1.6, 217.2, 3] },
    long: 9,
  },
  sun: {
    eye: [6.4, 217.6, -1.4],
    at: [200, 120, -52],
    fov: 0.95,
    to: { at: [330, 96, -90], fov: 0.7 },
    long: 8,
  },
  slope: glass([424, 92, -150], [424, 80, -142], 0.3, 0.5, 9, 0.24),
  road: glass([389, 68, -104], [372, 66, -99], 0.13, 0.8, 10),
  tarn: glass([396, 66, -97], [386, 66, -92], 0.12, 0.8, 10),
  lamps: glass([418, 70, -112], [398, 68, -106], 0.12, 0.8, 10),
  wall: glass([416, 74, -158], [432, 72, -128], 0.13, 0.8, 10),
  warning: glass([432, 74, -148], [446, 72, -146], 0.13, 0.8, 10),
  ines: {
    eye: [331, 71.7, -85],
    at: [352, 71.4, -93],
    fov: 0.7,
    to: { eye: [335, 72.3, -87] },
    long: 12,
  },
  /** From behind those who got out, over their heads. */
  dusk: {
    eye: [366, 70.4, -98.5],
    at: [0, 128, 0],
    fov: 0.75,
    to: { eye: [364, 71.2, -98] },
    long: 20,
  },
};

const ease = (t: number): number => t * t * (3 - 2 * t);

export function createEnding(engine: Engine, sim: Sim, valley: Valley, story: Pick<Story, "beat">) {
  const rocks: number[] = [];
  for (let i = 0; i * HELD_STRIDE < valley.held.length; i++)
    if (valley.held[i * HELD_STRIDE + 8] === EastLook.slide) rocks.push(i);
  let beat: Beat | null = null;
  let since = 0;
  let fell = -1;

  const dust = (dt: number, more: number): void => {
    for (let r = 0; r < rocks.length; r++) {
      const o = THINGS_AT + rocks[r]! * THING_STRIDE;
      if (sim.floats[o + Thing.progress]! <= 0) continue;
      // Rolls out ahead of the rocks, and up.
      engine.effects.emit(
        ParticleKind.smoke,
        sim.floats[o]!,
        sim.floats[o + 1]!,
        sim.floats[o + 2]!,
        1.5 * Math.sin(r * 2.4),
        1.6 + (r % 3),
        4 + 1.5 * Math.cos(r * 1.7),
        dt * more,
      );
    }
  };

  return {
    /** After every other camera. True while it holds the picture. */
    update(camera: Camera, dt: number): boolean {
      const now = story.beat;
      if (now !== beat) {
        beat = now;
        since = 0;
        if (now === "sun") {
          // It goes on by itself from here, whoever rang for it.
          valley.command(CommandKind.setFlag, Flag.HOURS + Hour.dusk);
          valley.command(CommandKind.turnTo, Hour.dusk);
        }
        if (now === "slope") {
          valley.command(CommandKind.setFlag, Flag.SLOPE_FALLS);
          fell = 0;
        }
      }
      if (now === null) return false;
      since += dt;
      if (fell >= 0) {
        fell += dt;
        // Thick while it comes down, then it hangs over the roofs for a minute.
        dust(dt, fell < 9 ? 16 : Math.max(0, 3 - (fell - 9) / 20));
      }
      const { eye, at: aim, fov, to, long = 1 } = SHOTS[now];
      const t = ease(Math.min(1, since / long));
      // The hill is felt up here too.
      const shake = now === "slope" ? 0.7 * Math.exp(-(((since - 4) / 2.5) ** 2)) : 0;
      for (let c = 0; c < 3; c++) {
        camera.position[c] = eye[c]! + ((to?.eye?.[c] ?? eye[c]!) - eye[c]!) * t;
        camera.target[c] =
          aim[c]! + ((to?.at?.[c] ?? aim[c]!) - aim[c]!) * t + shake * Math.sin(since * 37 + c * 2);
      }
      camera.fov = fov + ((to?.fov ?? fov) - fov) * t;
      camera.roll = 0;
      return true;
    },
  };
}
