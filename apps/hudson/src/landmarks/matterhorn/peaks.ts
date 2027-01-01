/** The Matterhorn: four ridges, four faces, two summits side by side, sharp over the map's round one. */
import { massif, type Massif } from "../kit/massif";
import type { Model } from "../kit/model";
import { MATTERHORN, MONTE_ROSA, WEISSHORN } from "./ground";

const horn: Massif = {
  x: -7841,
  z: 2618,
  ground: MATTERHORN,
  step: 100,
  rock: "gneissSnow",
  seed: 61,
  // White lies on the north and on the lower east wall; the south is bare soon after a fall.
  snow: (b) => (b < 40 || b > 325 ? 0.72 : b < 125 ? 0.6 : b < 255 ? 0.18 : 0.4),
  ridges: [
    // The Hörnli ridge to the north-east, by which most come: shoulder, Solvay hut, down to the lower hut.
    {
      bearing: 57,
      bend: 8,
      crest: [
        [0, 4478],
        [35, 4456],
        [90, 4350],
        [135, 4262],
        [215, 4236],
        [290, 4128],
        [425, 4000],
        [600, 3850],
        [800, 3694],
        [1000, 3548],
        [1200, 3410],
        [1500, 3250],
      ],
      flank: 1.35,
    },
    // The Zmutt ridge: over its nose, past the teeth, out into snow.
    {
      bearing: 306,
      bend: 12,
      crest: [
        [0, 4478],
        [70, 4462],
        [120, 4382],
        [185, 4230],
        [300, 4120],
        [430, 4030],
        [560, 3900],
        [700, 3815],
        [900, 3690],
        [1200, 3520],
        [1500, 3400],
      ],
      flank: 1.3,
    },
    // The Lion ridge over the Italian summit and Pic Tyndall.
    {
      bearing: 257,
      bend: -14,
      crest: [
        [0, 4478],
        [40, 4468],
        [85, 4476],
        [140, 4420],
        [210, 4300],
        [330, 4244],
        [420, 4160],
        [600, 3985],
        [800, 3840],
        [1000, 3680],
        [1200, 3565],
      ],
      flank: 1.3,
    },
    // The Furggen ridge, the steepest, with the shoulder below the summit.
    {
      bearing: 127,
      bend: -6,
      crest: [
        [0, 4478],
        [38, 4448],
        [66, 4322],
        [90, 4246],
        [175, 4206],
        [260, 4060],
        [420, 3830],
        [650, 3570],
        [850, 3420],
        [1100, 3290],
        [1300, 3262],
      ],
      flank: 1.4,
    },
  ],
};

const matterhorn: Model = {
  id: "matterhorn",
  marks: [6],
  at: [horn.x, 3900, horn.z],
  far: 6500,
  build(kit) {
    massif(kit, matterhorn.at, horn);
    // The small hut for those whom the weather catches, four thousand metres up on the ridge.
    const [r, turn] = [418, (62.5 * Math.PI) / 180];
    const [x, y, z] = [Math.sin(turn) * r, 4000 - 3900, -Math.cos(turn) * r];
    kit.near("dryStone").box([x, y, z], [7, 12, 6]);
    kit.near("steelBrown").box([x, y + 7.4, z], [6, 3.4, 4.6]);
    kit.near("steelGrey").box([x, y + 9.3, z], [6.8, 0.4, 5.4]);
  },
};

/** Monte Rosa: the Dufourspitze as a narrow crest of rock, the Nordend and the Zumsteinspitze beside it. */
const rosa: Massif = {
  x: 8266,
  z: 7007,
  ground: MONTE_ROSA,
  step: 100,
  rock: "gneissSnow",
  seed: 71,
  snow: (b) => (b > 200 || b < 40 ? 0.86 : 0.55),
  rough: 9,
  columns: 150,
  rings: 44,
  ridges: [
    {
      bearing: 24,
      crest: [
        [0, 4634],
        [110, 4565],
        [300, 4522],
        [450, 4548],
        [584, 4609],
        [700, 4520],
        [900, 4400],
      ],
      flank: 0.95,
    },
    {
      bearing: 149,
      crest: [
        [0, 4634],
        [110, 4575],
        [350, 4482],
        [500, 4510],
        [631, 4563],
        [760, 4480],
        [950, 4440],
      ],
      flank: 0.8,
    },
    {
      bearing: 268,
      crest: [
        [0, 4634],
        [70, 4618],
        [160, 4590],
        [300, 4520],
        [500, 4440],
        [800, 4330],
        [1000, 4210],
      ],
      flank: 0.95,
    },
  ],
};
/** The Weisshorn: three clean ridges, white to the top. */
const weiss: Massif = {
  x: -3397,
  z: -11_244,
  ground: WEISSHORN,
  step: 100,
  rock: "gneissSnow",
  seed: 81,
  snow: (b) => (b > 200 || b < 100 ? 0.84 : 0.6),
  rough: 10,
  columns: 150,
  rings: 44,
  ridges: [
    {
      bearing: 338,
      crest: [
        [0, 4506],
        [100, 4462],
        [200, 4425],
        [300, 4392],
        [450, 4318],
        [600, 4250],
        [800, 4180],
        [1000, 4100],
      ],
      flank: 1.15,
    },
    {
      bearing: 100,
      crest: [
        [0, 4506],
        [100, 4428],
        [200, 4335],
        [300, 4258],
        [450, 4138],
        [600, 4042],
        [800, 3935],
        [1000, 3860],
      ],
      flank: 1.15,
    },
    {
      bearing: 214,
      crest: [
        [0, 4506],
        [100, 4452],
        [200, 4362],
        [300, 4270],
        [450, 4140],
        [600, 4020],
        [800, 3895],
        [1000, 3710],
      ],
      flank: 1.15,
    },
  ],
};

const model = (id: string, m: Massif, height: number): Model => {
  const at = [m.x, height, m.z] as const;
  return {
    id,
    at: [...at],
    far: 6000,
    build: (kit) => massif(kit, [...at], m),
  };
};
export const PEAKS: readonly Model[] = [
  matterhorn,
  model("monte-rosa", rosa, 4400),
  model("weisshorn", weiss, 4200),
];
/** For the test that their feet go into the map. */
export const MASSIFS = { horn, rosa, weiss };
