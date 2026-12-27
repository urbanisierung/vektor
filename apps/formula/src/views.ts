import type { Engine } from "@vektor/engine";
import { ANSWER, openRoad, type Road } from "@vektor/formula-wasm";
import type { Pose, Sim } from "@vektor/shell";
import type { MoodName } from "./part";
import { poseStill } from "./show";

/** Set by `mark`: metres along the road, right of its centre, over the ground, and how far ahead it looks. */
let spot: number[] | null = null;
let road: Road | null = null;
/** `shot=own@dusk,valley@dusk,own@mist`: the hour of a still. Go somewhere else between two hours, or the lens keeps the old light. */
export const hour: { name: MoodName | null } = { name: null };

/**
 * `shot=at@1388` stands in the middle of the road at 1388 m; `at@2212:-20:6:60` beside it, higher, looking 60 m ahead; two
 * more numbers are the target's place across the road and its height.
 * `own@tv:80`, `own@flight:4`, `own@flag:2`, `own@podium:6`: television, see show/index.ts. */
export const mark = (sim: Sim, says: string): void => {
  poseStill(says);
  if (/^[a-z]+:/.test(says)) return;
  if (Number.isNaN(Number.parseFloat(says))) {
    hour.name = says as MoodName;
    return;
  }
  road ??= openRoad(sim, Number(new URLSearchParams(location.search).get("track") ?? 0));
  spot = says.split(":").map(Number);
};
export const arrived = ({ camera, lens }: Engine): void => {
  if (!spot || !road) return;
  const [s = 0, d = 0, up = 1.6, ahead = 60, aside = 0, over = 1] = spot;
  const found = road.at([s, d, s + ahead, aside]);
  camera.position.set([found[0]!, found[1]! + up, found[2]!]);
  camera.target.set([found[ANSWER]!, found[ANSWER + 1]! + over, found[ANSWER + 2]!]);
  camera.roll = 0;
  spot = null;
  // Another place: nothing of the picture before it stays, not even in water.
  lens.cut = true;
};

/**
 * Cameras for stills, metres: x east, z south, y above the start line. Any other name keeps the game's own view:
 * `shot=own&ticks=600&camera=cockpit`.
 */
export const VIEWS: Readonly<Record<string, Pose>> = {
  above: { eye: [-300, 1300, 1500], at: [0, 0, 100] },
  // The land: from the wood's edge over the circuit into the valley, back at the Tauern, fields, a village.
  valley: { eye: [-350, 262, -900], at: [100, 0, 600] },
  tauern: { eye: [250, 130, 1500], at: [-200, 40, -600] },
  fields: { eye: [500, 40, 1250], at: [100, -20, 1900] },
  village: { eye: [-1000, 60, 250], at: [-780, 0, 700] },
};
