/** What a pilot can look at and touch, by machine: where it is, what it is called, what it is for. */
import { Aircraft } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import { CYCLIC, COLLECTIVE, PEDAL } from "../wasp/cabin-controls";
import {
  KEY_AT as WASP_KEY,
  LAND_AT as WASP_LAND,
  panelFrame as waspPanel,
  WASP_DIALS,
} from "../wasp/cabin-panel";
import { EYE as WASP_EYE } from "../wasp/shape";
import { FLAP_AT, QUADRANT, WHEEL } from "../heron/cabin-controls";
import {
  HERON_DIALS,
  KEY_AT as HERON_KEY,
  LAND_AT as HERON_LAND,
  panelFrame as heronPanel,
} from "../heron/cabin-panel";
import { EYE as HERON_EYE } from "../heron/shape";
import { BRAKE, COLUMN, FLAP, PLUNGERS } from "../kite/cabin-controls";
import { KEY_AT, KITE_DIALS, LAND_AT, panelFrame } from "../kite/cabin-panel";
import { EYE } from "../kite/shape";
import type { Dial } from "./instruments";
import type { Frame } from "./panel";

/** How the hand uses it; a dial is only read. */
export type Use = "read" | "press" | "throttle" | "flaps" | "stick" | "pedal";

export interface Element {
  /** As the lessons call it. */
  id: string;
  name: string;
  text: string;
  /** By keys, if any. */
  keys: string;
  use: Use;
  /** Aircraft's axes, metres. */
  at: V3;
  /** Metres from its middle that belong to it. */
  radius: number;
  /** Where it goes by its share 0..1, from `at`. */
  way?: V3;
  /** Down the screen is more: a flap lever. */
  down?: true;
  /** Of a pedal: -1 left. */
  side?: -1 | 1;
}

type Words = readonly [name: string, text: string, keys?: string];
const WORDS = {
  airspeed: [
    "Airspeed",
    "How fast the air meets the wing. The white arc is for flaps, the red line is the limit.",
  ],
  horizon: ["Horizon", "Blue is sky, brown is earth. Shows bank, and nose up or down."],
  altimeter: [
    "Altimeter",
    "Height above the sea. Long hand: hundreds of feet. Short hand: thousands.",
  ],
  heading: ["Heading", "Where the nose points, in degrees. 360 is north, 90 is east."],
  vsi: ["Climb and sink", "How fast you climb or sink. In the middle you fly level."],
  turn: [
    "Turn and slip",
    "The little wings show how fast you turn. The ball stays in the middle when nose and flight agree.",
  ],
  rpm: ["Revs", "Turns of the engine in a minute."],
  fuel: ["Fuel", "What is left in the tank."],
  oilPressure: [
    "Oil pressure",
    "In the green while the engine runs. Drops to nothing when it stops.",
  ],
  oilTemperature: ["Oil temperature", "Warms up after the start. Green is good."],
  amps: ["Ammeter", "Whether the battery is charged by the engine or drained."],
  clock: ["Clock", "The time of day."],
  compass: ["Compass", "Swims in oil and needs no power. It swings in turns: read it when level."],
  map: ["Moving map", "You are in the middle. North is up."],
  key: ["Key", "Starts and stops the engine.", "I"],
  lights: ["Lights", "Landing and position lights.", "L"],
  brake: [
    "Parking brake",
    "Pull it to stand still while the engine runs. Push it in to roll.",
    "B",
  ],
  throttle: ["Throttle", "Power. In is full, out is idle.", "Shift and Ctrl"],
  lever: ["Throttle", "Power. Forward is full, back is idle.", "Shift and Ctrl"],
  flaps: ["Flaps", "They let the wing carry you at lower speed, for landing.", "F down, R up"],
  yoke: ["Yoke", "Turn it to bank. Pull to raise the nose, push to lower it.", "Arrows or WASD"],
  pedals: ["Pedals", "Swing the nose left and right. On the ground they steer.", "Q and E"],
  toes: ["Pedals", "Turn her on the spot.", "Q and E"],
  collective: [
    "Lever",
    "Raises and lowers her: the blades of the main rotor take a bigger bite.",
    "Shift and Ctrl",
  ],
  cyclic: ["Stick", "Tilts the rotor. She goes where you tilt it.", "Arrows or WASD"],
  mixture: [
    "Mixture",
    "How much fuel goes to the air. Red, all the way in: rich. It looks after itself.",
  ],
  carb: ["Carburettor heat", "Warm air against ice. It looks after itself."],
  trim: ["Trim", "Takes the strain off the yoke. It looks after itself."],
} as const satisfies Record<string, Words>;

type Word = keyof typeof WORDS;
const element = (
  word: Word,
  use: Use,
  at: V3,
  radius: number,
  more: Partial<Element> = {},
): Element => {
  const [name, text, keys = ""]: Words = WORDS[word];
  return { id: word, name, text, keys, use, at, radius, ...more };
};
const dials = (f: Frame, all: readonly Dial[]): Element[] =>
  all.flatMap(({ face, at, radius }) =>
    face in WORDS ? [element(face as Word, "read", f.at(at[0], at[1]), radius)] : [],
  );
const times = ([x, y, z]: V3, k: number): V3 => [x * k, y * k, z * k];

function kite(): Element[] {
  const f = panelFrame();
  return [
    ...dials(f, KITE_DIALS),
    element("compass", "read", [0, 0.605, -0.7], 0.04),
    element("map", "read", f.at(0.064, 0.13), 0.055),
    element("key", "press", f.at(...KEY_AT, 0.02), 0.028),
    element("lights", "press", f.at(...LAND_AT, 0.01), 0.013),
    element("brake", "press", f.at(BRAKE.a, BRAKE.b, 0.034), 0.034, {
      way: times(f.out, BRAKE.travel),
    }),
    element("throttle", "throttle", f.at(PLUNGERS.throttle, PLUNGERS.b, 0.08), 0.025, {
      way: times(f.out, -0.05),
    }),
    element("mixture", "read", f.at(PLUNGERS.mixture, PLUNGERS.b, 0.04), 0.02),
    element("carb", "read", f.at(PLUNGERS.carb, PLUNGERS.b, 0.03), 0.016),
    element("flaps", "flaps", f.at(FLAP.a + 0.01, FLAP.top, 0.03), 0.026, {
      way: times(f.up, -FLAP.travel),
      down: true,
    }),
    element("trim", "read", [0, -0.23, -0.45], 0.05),
    element("yoke", "stick", [EYE[0], COLUMN.y + 0.02, COLUMN.wheel], 0.11),
    ...([-1, 1] as const).map((side) =>
      element("pedals", "pedal", [EYE[0] + side * 0.085, -0.39, -0.84], 0.055, { side }),
    ),
  ];
}

function heron(): Element[] {
  const f = heronPanel();
  const [qx, qy, qz] = QUADRANT;
  return [
    ...dials(f, HERON_DIALS),
    element("key", "press", f.at(...HERON_KEY, 0.02), 0.032),
    element("lights", "press", f.at(...HERON_LAND, 0.01), 0.017),
    element("lever", "throttle", [qx - 0.046, qy + 0.14, qz + 0.05], 0.034, {
      id: "throttle",
      way: [0, -0.05, -0.085],
    }),
    element("flaps", "flaps", [FLAP_AT[0], FLAP_AT[1] - 0.035, FLAP_AT[2] - 0.02], 0.04, {
      way: [0, 0, 0.045],
      down: true,
    }),
    element("mixture", "read", [qx + 0.046, qy + 0.11, qz + 0.1], 0.026),
    element("yoke", "stick", WHEEL, 0.13),
    ...([-1, 1] as const).map((side) =>
      element("pedals", "pedal", [HERON_EYE[0] + side * 0.1, -0.43, -0.87], 0.065, { side }),
    ),
  ];
}

function wasp(): Element[] {
  const f = waspPanel();
  return [
    ...dials(f, WASP_DIALS),
    element("map", "read", f.at(-0.13, 0.02), 0.07),
    element("key", "press", f.at(...WASP_KEY, 0.015), 0.018),
    element("lights", "press", f.at(...WASP_LAND, 0.01), 0.013),
    element(
      "collective",
      "throttle",
      [COLLECTIVE[0], COLLECTIVE[1] + 0.15, COLLECTIVE[2] - 0.38],
      0.06,
      {
        way: [0, 0.09, 0.02],
      },
    ),
    element("cyclic", "stick", [CYCLIC[0], CYCLIC[1] + 0.41, CYCLIC[2] + 0.055], 0.06),
    ...([-1, 1] as const).map((side) =>
      element("toes", "pedal", [WASP_EYE[0] + side * 0.105, PEDAL.y, PEDAL.z], 0.055, {
        id: "pedals",
        side,
      }),
    ),
  ];
}

const made = new Map<number, readonly Element[]>();
/** Of an aircraft, by `Aircraft`. Made once. */
export function elementsOf(aircraft: number): readonly Element[] {
  let all = made.get(aircraft);
  if (!all) {
    all = (aircraft === Aircraft.heli ? wasp : aircraft === Aircraft.sea ? heron : kite)();
    made.set(aircraft, all);
  }
  return all;
}
