/**
 * Arctic Night: a black room with a mirror for a floor. Whoever stands still before Church's picture sees its
 * northern lights come out of the frame.
 */
import { BEAM_FLOATS, type Beams, LIGHT_FLOATS, LightKind, MAX_BEAMS } from "@vektor/engine";
import { PAINTINGS } from "../art/catalogue";
import { ceiling, floor, linings, walls } from "../build/shell";
import type { Kit } from "../look/kit";
import { onWall } from "../plan";
import { benchesOf, blockBench } from "./parts";

const work = PAINTINGS.find((p) => p.id === "aurora")!;
const SOURCE = onWall("aurora", work.side, work.u, work.y ?? 1.9);
/** Rays in each of the two curtains. */
const RAYS = MAX_BEAMS / 2;
const LAMPS = 4;

/**
 * Where the foot of a curtain hangs: `s` runs from the picture (0) through the room (1). Written into `out`.
 * Exported for tests.
 */
export function foot(out: Float32Array, s: number, curtain: number, t: number): void {
  const side = curtain ? -1 : 1;
  const rise = 1 - Math.exp(-s * 7);
  const sway =
    Math.sin(s * 5.2 + t * 0.23 + curtain * 2.1) * 2.1 +
    Math.sin(s * 11 - t * 0.37 + curtain) * 0.55;
  const fold = Math.sin(s * 46 + t * 0.5) * 0.12 * rise;
  out[0] =
    SOURCE[0] +
    side * (0.35 + s * 3.4) * Math.min(1, s * 5) +
    sway * rise * Math.min(1, s * 2.5) +
    fold;
  out[1] = SOURCE[1] + 0.1 + rise * (2.1 + 0.35 * Math.sin(s * 8 + t * 0.4 + curtain));
  out[2] = SOURCE[2] + 0.05 + s * 11.6 + Math.sin(s * 17 + t * 0.3) * 0.35 * rise;
}

export interface Aurora {
  /** 0 asleep in the picture, 1 all over the ceiling. */
  readonly awake: number;
  update(dt: number, x: number, z: number, here: boolean, seen: boolean): void;
  /** For stills. */
  wake(): void;
}

export function buildAurora(kit: Kit): Aurora {
  const r = kit.room("aurora");
  const { m } = r;
  floor(r, "aurora", m.blackFloor);
  walls(r, "aurora", m.black);
  linings(r, "aurora", m.black, { casing: 0, out: 0, thick: 0.02 });
  ceiling(r, "aurora", m.black, 7.55);
  for (const b of benchesOf("aurora")) blockBench(r, b, m.lacquer, m.black);

  const { beams, lights }: { beams: Beams; lights: { data: Float32Array } } = kit.engine;
  const lamps = Array.from({ length: LAMPS }, () =>
    kit.lamp(
      {
        kind: LightKind.point,
        position: [SOURCE[0], 5, SOURCE[2] + 3],
        direction: [0, -1, 0],
        color: [0, 0, 0],
        range: 9,
      },
      r.room,
      "self",
    ),
  );
  const p = new Float32Array(3);
  let awake = 0;
  let time = 0;
  return {
    get awake() {
      return awake;
    },
    wake() {
      awake = 1;
      time = 40;
    },
    update(dt, x, z, here, seen) {
      time += dt;
      const close = here && Math.hypot(x - SOURCE[0], z - SOURCE[2]) < 6.5;
      if (close || (here && awake > 0.12)) awake = Math.min(1, awake + dt / 14);
      else if (!here) awake = Math.max(0, awake - dt / 8);
      const { data } = beams;
      if (awake === 0 || !seen) {
        beams.count = 0;
        for (const lamp of lamps)
          lights.data.fill(0, lamp.index * LIGHT_FLOATS + 4, lamp.index * LIGHT_FLOATS + 7);
        return;
      }
      const front = awake * 1.15;
      for (let i = 0; i < 2 * RAYS; i++) {
        const curtain = i < RAYS ? 0 : 1;
        const s = ((i % RAYS) + 0.5) / RAYS;
        foot(p, s, curtain, time);
        const o = i * BEAM_FLOATS;
        // Slow waves of light run along the curtain, and quick ones shimmer.
        const slow = 0.5 + 0.5 * Math.sin(s * 9 - time * 0.55 + curtain * 1.7);
        const quick = 0.72 + 0.28 * Math.sin(s * 73 + time * 2.1) * Math.sin(s * 31 - time * 1.3);
        const reached = Math.max(0, Math.min(1, (front - s) * 6));
        const strength = 0.34 * reached * quick * (0.18 + slow * slow) * Math.min(1, 0.25 + s * 4);
        // Green below the middle of the room, teal near the picture, a breath of crimson as in the painting.
        const red = Math.max(0, Math.sin(s * 6.3 + curtain * 2.6 + time * 0.08)) ** 6;
        const high = (0.5 + 1.9 * slow) * Math.min(1, 0.25 + s * 3);
        data[o] = p[0]!;
        data[o + 1] = p[1]!;
        data[o + 2] = p[2]!;
        data[o + 3] = 0.085 + 0.05 * Math.min(1, s * 4);
        data[o + 4] = p[0]! + 0.25 * high * Math.sin(s * 5);
        data[o + 5] = Math.min(7.5, p[1]! + high);
        data[o + 6] = p[2]! + 0.3 * high;
        data[o + 7] = 1;
        data[o + 8] = strength * (0.12 + 1.5 * red);
        data[o + 9] = strength * (0.95 - 0.7 * red);
        data[o + 10] = strength * (0.62 - 0.3 * red + 0.25 * Math.sin(s * 4 + time * 0.1));
      }
      beams.count = 2 * RAYS;
      for (let i = 0; i < LAMPS; i++) {
        const s = 0.16 + (i / LAMPS) * 0.8;
        foot(p, s, i & 1, time);
        const o = lamps[i]!.index * LIGHT_FLOATS;
        const k =
          Math.max(0, Math.min(1, (front - s) * 4)) * (0.6 + 0.4 * Math.sin(s * 9 - time * 0.55));
        lights.data[o] = p[0]!;
        lights.data[o + 1] = p[1]! + 0.4;
        lights.data[o + 2] = p[2]!;
        lights.data[o + 4] = 0.25 * k;
        lights.data[o + 5] = 1.7 * k;
        lights.data[o + 6] = 1.15 * k;
      }
    },
  };
}
