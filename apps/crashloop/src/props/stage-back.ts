/** Furniture and clutter of the back of the ground floor: the platform and what lies beyond it. */
import type { AreaId } from "../building/plan";
import { floor, type Furnishing, on, put, showing, stuck, wall } from "./rules";

export const BACK: Partial<Record<AreaId, readonly Furnishing[]>> = {
  platform: [
    showing("estimate", put("board", "whiteboardframe", wall("south", 5, 1.55))),
    // The certificate press: a desk with a stamp and a queue of one.
    put("basket", "wirebasket", floor(1.9, -7.62, 180)),
    put("gate", "lectern", floor(-1.1, -2.8, 180)),
    put("mailbox", "suggestionbox", floor(3.05, -7.6, 180), "DEAD LETTERS"),
    put("crates-3", "box", floor(8.2, -13.5, -16)),
  ],
  storage: [
    showing("rota", put("board", "noticeboard", wall("north", 1, 1.55))),
    put("tapes", "box", floor(8.4, -21.6, -7)),
    put("tapes-2", "box", stuck("tapes", "top", 0, 0, { turn: 8 })),
  ],
  operator: [
    showing("ticTacToe", put("board", "whiteboardframe", wall("south", 18.34, 1.55))),
    // The chair that must not be moved.
    put("fan", "standingfan", floor(19.4, -9.6, -60)),
  ],
  vault: [
    put("book", "lectern", floor(12.6, -12.9, 180)),
    put("extinguisher", "fireextinguisher", floor(19.7, -13, -90)),
  ],
  controlplane: [showing("clubs", put("board", "noticeboard", wall("west", -8, 1.55)))],
  legacy: [
    showing("legacy", put("board", "noticeboard", wall("south", 25, 1.55))),
    put("tapes", "sideboard", floor(28.2, -21.8, 0)),
    put("tapes-lamp", "lamp", on("tapes", -0.45, 0.02)),
    put("cables-3", "cablecoil", floor(29.2, -16.2, 0)),
    put("hook", "hookrack", wall("east", -20.2, 1.8)),
    put("strip", "powerstrip", floor(27.1, -18.4, 85)),
  ],
  deadend: [put("web", "cobweb", wall("north", 21.6, 3.2))],
};
