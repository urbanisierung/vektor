/** Which room sounds how, when a foot lands, and what the elevator plays. No audio in here. */
import type { AreaId } from "../building/plan";

export const SURFACES = ["concrete", "metal", "carpet", "tiles", "gravel", "stone"] as const;
export type Surface = (typeof SURFACES)[number];

export const BEDS = [
  "lobby",
  "desk",
  "kitchen",
  "warroom",
  "noc",
  "console",
  "customers",
  "operator",
  "platform",
  "vault",
  "storage",
  "nodes",
  "controlplane",
  "security",
  "legacy",
  "rooftop",
  "corridor",
] as const;
export type Bed = (typeof BEDS)[number];

export interface Room {
  surface: Surface;
  bed: Bed;
}

const room = (surface: Surface, bed: Bed): Room => ({ surface, bed });

export const ROOMS: Readonly<Record<AreaId, Room>> = {
  lobby: room("stone", "lobby"),
  desk: room("carpet", "desk"),
  kitchen: room("tiles", "kitchen"),
  warroom: room("carpet", "warroom"),
  noc: room("carpet", "noc"),
  console: room("concrete", "console"),
  customers: room("concrete", "customers"),
  operator: room("concrete", "operator"),
  platform: room("concrete", "platform"),
  vault: room("stone", "vault"),
  storage: room("concrete", "storage"),
  nodes: room("metal", "nodes"),
  controlplane: room("stone", "controlplane"),
  security: room("carpet", "security"),
  legacy: room("concrete", "legacy"),
  rooftop: room("gravel", "rooftop"),
  spine: room("concrete", "corridor"),
  upper: room("concrete", "corridor"),
  stairs: room("concrete", "corridor"),
  deadend: room("concrete", "corridor"),
};

export const roomOf = (area: AreaId): Room => ROOMS[area];

const WALK_STRIDE = 0.75;
const RUN_STRIDE = 0.95;
/** Metres per second above which it is running. */
const RUNNING = 4.2;

/** Call once per frame with the metres walked so far: true when a foot lands. */
export function createStepper(): (metres: number, speed: number) => boolean {
  let landed = Number.NaN;
  return (metres, speed) => {
    // The first frame, or somebody was put somewhere else and counts from zero again.
    if (Number.isNaN(landed) || metres < landed) landed = metres;
    if (metres - landed < (speed > RUNNING ? RUN_STRIDE : WALK_STRIDE)) return false;
    landed = metres;
    return true;
  };
}

/** Beats per minute of the elevator. */
export const TEMPO = 126;

/** One chord per bar as MIDI notes, the bass first. */
export const CHORDS: readonly (readonly number[])[] = [
  [48, 64, 67, 71],
  [45, 64, 67, 72],
  [50, 65, 69, 72],
  [43, 65, 71, 76],
  [52, 62, 67, 71],
  [45, 61, 67, 70],
  [50, 65, 69, 72],
  [43, 65, 69, 71],
  [53, 64, 69, 72],
  [53, 63, 68, 72],
  [52, 62, 67, 71],
  [45, 61, 67, 71],
  [50, 65, 69, 72],
  [43, 65, 71, 74],
  [48, 64, 69, 74],
  [43, 65, 69, 74],
];

/** Beat from the start, MIDI note, beats held. */
export const MELODY: readonly (readonly [number, number, number])[] = [
  [0.5, 76, 1],
  [2, 79, 1.5],
  [4, 81, 0.5],
  [4.5, 79, 0.5],
  [5, 76, 2],
  [8.5, 77, 1],
  [10, 81, 1.5],
  [12, 79, 3],
  [16.5, 74, 1],
  [18, 79, 1.5],
  [20, 82, 0.5],
  [20.5, 81, 0.5],
  [21, 79, 2],
  [24.5, 77, 1],
  [26, 76, 1],
  [27, 74, 0.5],
  [28, 71, 3],
  [32.5, 76, 1],
  [34, 81, 1.5],
  [36, 80, 1],
  [37, 77, 2],
  [40.5, 79, 1],
  [42, 74, 1.5],
  [44, 73, 1],
  [45, 76, 2],
  [48.5, 77, 0.5],
  [49, 76, 0.5],
  [49.5, 74, 1],
  [52, 71, 1],
  [53.5, 74, 1],
  [56, 72, 4],
];
