/** Eiger, Mönch and Jungfrau: one dark wall and two white heads, as high as they are and with their ridges. */
import { massif, type Massif } from "../kit/massif";
import type { Model } from "../kit/model";
import type { P2 } from "../kit/shape";
import { EIGER, JUNGFRAU, MOENCH } from "./ground";

/** A crest by its heights every so many metres. */
const crest = (at: readonly number[], high: readonly number[]): P2[] =>
  at.map((r, i): P2 => [r, high[i]!]);
const R = [0, 100, 200, 300, 450, 600, 800, 1000];

const eiger: Massif = {
  x: 8050,
  z: 2490,
  ground: EIGER,
  step: 100,
  rock: "alpGraniteSnow",
  seed: 91,
  // The north face is too steep to be white: snow lies on its bands and in the White Spider only.
  snow: (b) => (b > 285 || b < 40 ? 0.5 : b < 130 ? 0.42 : b < 230 ? 0.62 : 0.66),
  rough: 30,
  bed: 90,
  shelf: 0.3,
  columns: 220,
  rings: 52,
  ridges: [
    // The Mittellegi ridge.
    { bearing: 58, crest: crest(R, [3967, 3938, 3915, 3872, 3705, 3590, 3480, 3405]), flank: 1.7 },
    // The west flank's edge, and the south ridge to the two Eigerjöcher.
    { bearing: 262, crest: crest(R, [3967, 3880, 3780, 3672, 3545, 3410, 3215, 3060]), flank: 1.1 },
    { bearing: 206, crest: crest(R, [3967, 3905, 3850, 3790, 3680, 3560, 3435, 3370]), flank: 1.3 },
    { bearing: 168, crest: crest(R, [3967, 3900, 3818, 3735, 3630, 3590, 3580, 3570]), flank: 1.2 },
  ],
};

const moench: Massif = {
  x: 7440,
  z: 4620,
  ground: MOENCH,
  step: 100,
  rock: "alpGraniteSnow",
  seed: 101,
  snow: (b) => (b > 300 || b < 30 ? 0.7 : 0.86),
  rough: 13,
  columns: 180,
  rings: 46,
  ridges: [
    {
      bearing: 110,
      crest: crest(R, [4110, 4075, 4022, 3940, 3850, 3760, 3640, 3600]),
      flank: 0.95,
    },
    {
      bearing: 228,
      crest: crest(R, [4110, 4070, 4012, 3945, 3840, 3725, 3570, 3420]),
      flank: 1.05,
    },
    { bearing: 40, crest: crest(R, [4110, 4032, 3945, 3865, 3795, 3745, 3735, 3700]), flank: 1.05 },
    // The Nollen, a nose of ice in the north face.
    { bearing: 318, crest: crest(R, [4110, 4010, 3870, 3745, 3570, 3400, 3190, 3050]), flank: 1.2 },
  ],
};

const jungfrau: Massif = {
  x: 4720,
  z: 7030,
  ground: JUNGFRAU,
  step: 100,
  rock: "alpGraniteSnow",
  seed: 111,
  snow: (b) => (b > 280 || b < 80 ? 0.84 : b < 160 ? 0.8 : 0.4),
  rough: 14,
  columns: 210,
  rings: 52,
  ridges: [
    {
      bearing: 36,
      crest: crest(R, [4158, 4078, 3995, 3935, 3900, 3888, 3780, 3640]),
      flank: 1,
    },
    {
      bearing: 142,
      crest: crest(R, [4158, 4068, 3972, 3895, 3868, 3872, 3725, 3630]),
      flank: 1,
    },
    {
      bearing: 250,
      crest: crest(R, [4158, 4092, 4005, 3915, 3805, 3685, 3510, 3325]),
      flank: 1.25,
    },
    // The Silberhorn, the smooth white cone before its north-west side.
    {
      bearing: 316,
      crest: crest(R, [4158, 4062, 3985, 3905, 3765, 3660, 3690, 3500]),
      flank: 1,
    },
    { bearing: 0, crest: crest(R, [4158, 4070, 4005, 3940, 3790, 3600, 3395, 3325]), flank: 1.1 },
  ],
};

const model = (id: string, m: Massif, height: number): Model => ({
  id,
  at: [m.x, height, m.z],
  far: 6500,
  build: (kit) => massif(kit, [m.x, height, m.z], m),
});
export const PEAKS: readonly Model[] = [
  model("eiger", eiger, 3400),
  model("moench", moench, 3700),
  model("jungfrau", jungfrau, 3700),
];
/** For the test that their feet go into the map. */
export const MASSIFS = { eiger, moench, jungfrau };
