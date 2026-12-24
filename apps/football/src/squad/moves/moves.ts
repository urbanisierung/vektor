/** Which move belongs to which act. A move writes over what gait and arms have written; `Mover` says what it may read and write. */
import { Act } from "@vektor/football-wasm";
import { StageAct } from "../../part";
import type { Mover } from "./mover";

export const MOVES: Readonly<Record<number, (me: Mover) => void>> = {};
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
