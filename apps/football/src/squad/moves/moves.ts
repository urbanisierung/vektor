/** Which move belongs to which act. A move writes over what gait and arms have written; `Mover` says what it may read and write. */
import { Act } from "@vektor/football-wasm";
import { StageAct } from "../../part";
import * as air from "./air";
import * as emotions from "./emotions";
import * as ground from "./ground";
import * as keeper from "./keeper";
import type { Mover } from "./mover";

export const MOVES: Readonly<Record<number, (me: Mover) => void>> = {
  [Act.head]: air.head,
  [Act.trap]: air.trap,
  [Act.trick]: air.trick,
  [Act.slide]: ground.slide,
  [Act.fall]: ground.fall,
  [Act.stumble]: ground.stumble,
  [Act.dive]: keeper.dive,
  [Act.catch]: keeper.grab,
  [Act.hold]: keeper.hold,
  [Act.punch]: keeper.punch,
  [Act.throw]: keeper.throwOut,
  [Act.throwIn]: keeper.throwIn,
  [Act.celebrate]: emotions.celebrate,
  [Act.react]: emotions.react,
  [Act.signal]: emotions.signal,
  [StageAct.walkOut]: emotions.walkOut,
  [StageAct.lineUp]: emotions.lineUp,
  [StageAct.shake]: emotions.shake,
  [StageAct.applaud]: emotions.applaud,
  [StageAct.lift]: emotions.lift,
  [StageAct.toss]: emotions.toss,
};
/** Seconds in which an act replaces the one before; never longer than until the ball is met. */
export const FADES: Readonly<Record<number, number>> = {
  [Act.move]: 0.25,
  [Act.pass]: 0.12,
  [Act.shoot]: 0.12,
  [Act.loft]: 0.12,
  [Act.volley]: 0.12,
  [Act.tackle]: 0.1,
  [Act.slide]: 0.12,
  [Act.dive]: 0.1,
  [Act.catch]: 0.12,
  [Act.punch]: 0.12,
  [Act.head]: 0.12,
  [Act.hold]: 0.3,
  [Act.fall]: 0.12,
  [Act.celebrate]: 0.35,
  [Act.react]: 0.35,
  [Act.signal]: 0.3,
  [StageAct.lineUp]: 0.6,
  [StageAct.applaud]: 0.4,
};
