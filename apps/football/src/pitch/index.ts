/** The pitch: grass, lines and what the match leaves on them (`Engine.setTurf`). The goals belong to workstream `stadium`. */
import { TurfMow } from "@vektor/engine";
import { Match } from "@vektor/football-wasm";
import { Mesher } from "@vektor/shell";
import type { Ground } from "../clubs/list";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { createTraces } from "./traces";

export const HALF_LENGTH = 52.5;
export const HALF_WIDTH = 34;
export const GOAL_HALF = 3.66;
export const GOAL_HEIGHT = 2.44;
/** Half size of the natural grass; artificial grass lies around it as far as `AROUND`. */
export const GRASS = [56.5, 37] as const;
export const AROUND = [60.5, 42] as const;
/** Technical areas before the benches, on the far side from the gantry: min x, min z, max x, max z. */
export const AREAS = [
  [-22, -37.6, -8, -35],
  [8, -37.6, 22, -35],
] as const;

/** How each ground is mown, metres a stripe, and how its grass has come through the winter. */
const CARE: Readonly<Record<Ground, { mow: keyof typeof TurfMow; stripe: number; wear: number }>> =
  {
    bowl: { mow: "checks", stripe: 5.25, wear: 0.4 },
    tight: { mow: "across", stripe: 5.25, wear: 0.8 },
    canopy: { mow: "circles", stripe: 4.6, wear: 0.3 },
    harbour: { mow: "diagonal", stripe: 5.5, wear: 0.65 },
  };

/** 0..1, the same for the same words. */
const seedOf = (words: string): number => {
  let h = 2166136261;
  for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};

export function createPitch({ engine, fixture, seen, params }: Stage): Part {
  const { id, stadium } = fixture.home;
  const care = CARE[stadium.ground];
  const mow = (params.get("mow") as keyof typeof TurfMow | null) ?? care.mow;
  const turf = engine.setTurf({
    half: [HALF_LENGTH, HALF_WIDTH],
    grass: GRASS,
    around: AROUND,
    layer: SURFACES["turf"]!,
    repeat: 1.2,
    color: [0.062, 0.135, 0.022],
    mow: TurfMow[mow] ?? TurfMow.across,
    stripe: care.stripe,
    wear: care.wear,
    seed: seedOf(id),
    areas: AREAS,
  });
  // Dew falls when the sun is gone.
  const dew = Math.min(1, Math.max(0, (fixture.hour - 18.5) / 2)) * 0.35;
  turf.wet = { clear: dew, clouds: dew * 0.6, fog: 0.4, rain: 0.9, snow: 0.15 }[fixture.sky];
  turf.snow = fixture.sky === "snow" ? 0.72 : 0;

  const traces = createTraces(turf, engine.effects, seen);
  let begun = false;
  const one = engine.createTransforms(1);
  one.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const goals = new Mesher();
  for (const s of [-1, 1]) {
    const x = s * HALF_LENGTH;
    const [h, w] = [GOAL_HEIGHT + 0.06, GOAL_HALF + 0.06];
    for (const t of [-1, 1]) {
      goals.pipe(
        [
          [x, 0, t * w],
          [x, h, t * w],
        ],
        0.06,
        12,
      );
      goals.pipe(
        [
          [x, h, t * w],
          [x + s * 1.2, h, t * w],
          [x + s * 2, 0, t * w],
        ],
        0.025,
        8,
      );
    }
    goals.pipe(
      [
        [x, h, -w],
        [x, h, w],
      ],
      0.06,
      12,
    );
  }
  engine.addBatch({
    mesh: engine.addMesh(goals.build(30)),
    material: engine.addMaterial({ baseColor: [0.85, 0.85, 0.85], roughness: 0.35 }),
    transforms: one,
    instances: new Uint32Array([0]),
  });
  return {
    update(dt) {
      if (!begun) {
        begun = true;
        // The warm-up, then the match so far: stills and replays begin in the middle.
        traces.before(900 + seen.floats[Match.clock]!);
      }
      traces.update(dt, turf.wet, turf.snow);
    },
  };
}
