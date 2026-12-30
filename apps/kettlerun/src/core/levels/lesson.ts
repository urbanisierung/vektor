/** The practice garden: one place for each step of the lesson, `src/play/learn.ts`. Not in `LEVELS`: it is no part of the story. */
import { block, foe, type Level, pot, ramp, row } from "../level";

const DEEP = -7;
/** Its tea lights are where the steps begin, from the second one on. */
export const lesson: Level = {
  id: "garden",
  name: "Practice garden",
  start: [0, 0],
  goal: [178, 0],
  bottom: -5,
  left: -10,
  right: 194,
  solids: [
    block("bank", -12, 91, 0, DEEP),
    block("brick", 13, 3, 2.6, 0),
    block("stone", 25, 7, 5.2, DEEP),
    // Two walls to kick off from; one walks in below the first.
    block("wood", 39.2, 2, 9.6, 2.6),
    block("stone", 44, 6, 8, DEEP),
    block("bank", 82.4, 113.6, 0, DEEP),
    block("wood", 95, 3, 11.4, 5),
    block("brick", 152, 5, 6.2, 0),
  ],
  ledges: [],
  ramps: [ramp("bank", 157, 9, 6.2, 0, DEEP)],
  movers: [],
  pads: [],
  pots: [pot(57, 0, 1.7, 1.7, 5), pot(61, 0, 1.7, 1.7, 5)],
  gates: [{ x: 96, y: 0, w: 0.9, h: 5, wx: 92.2, wy: 1.2 }],
  drafts: [],
  thorns: [{ x: 128, y: 0, w: 4, h: 0.9 }],
  foes: [foe("bristle", 69.5, 0, 5), foe("bristle", 134, 0, 3), foe("louse", 144, 0, 4)],
  drops: [
    ...row(3, 0.7, 4),
    // Enough to boil, whatever was in the tank.
    ...row(103, 0.7, 17),
    ...row(103.6, 2.1, 16),
  ],
  sugar: [
    [14.5, 5.4],
    [47, 9.4],
    [154.5, 8],
  ],
  candles: [
    [8.5, 0],
    [20, 0],
    [34.5, 0],
    [52.5, 0],
    [65.5, 0],
    [85, 0],
    [100, 0],
    [140.5, 0],
    [169, 0],
  ],
  hints: [],
  route: [],
};
