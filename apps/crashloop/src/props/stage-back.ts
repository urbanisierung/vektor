/** Furniture and clutter of the back of the ground floor: the platform and what lies beyond it. */
import type { AreaId } from "../building/plan";
import {
  drop,
  floor,
  type Furnishing,
  on,
  press,
  put,
  type Rule,
  showing,
  stuck,
  wall,
} from "./rules";

/** On the floor there, or the nearest free place. */
const near = (x: number, z: number, turn: number): Rule => floor(x, z, turn, { give: 1.5 });

/** A group of posters and notes from `paper/backwalls.ts`. */
const hang = (name: string, screen: string, rule: Rule): Furnishing =>
  showing(screen, put(name, "sheet", rule));

/** Small things on a surface of the building: model, x, z, below which height, and turned. */
const litter = (
  list: readonly (readonly [string, number, number, number, number])[],
): Furnishing[] =>
  list.map(([model, x, z, below, turn], i) =>
    put(`bit-${i}`, model, drop(x, z, below, { turn, give: 0.25 })),
  );

/** Things on the floor, out of the way: model, x, z and turned. */
const heap = (list: readonly (readonly [string, number, number, number])[]): Furnishing[] =>
  list.map(([model, x, z, turn], i) => put(`floor-${i}`, model, near(x, z, turn)));

export const BACK: Partial<Record<AreaId, readonly Furnishing[]>> = {
  platform: [
    showing("estimate", put("board", "whiteboardframe", wall("south", 5, 1.55))),
    hang("queue", "bkQueue", wall("south", -6.45, 1.65)),
    hang("pipes", "bkPipes", wall("west", -7.7, 1.65)),
    // The certificate press: a desk with a stamp and a queue of one.
    put("press", "desk", near(8.05, -11.05, -90)),
    put("press-kettle", "kettle", on("press", 0.6, 0.1, { turn: 30 })),
    put("press-printer", "printer", near(6.05, -2.8, 180)),
    put("press-chair", "officechair", near(8.5, -12.45, 100)),
    put("press-mug", "mug", on("press", -0.55, 0.15, { turn: 80 })),
    put("press-papers", "paperstack", on("press", -0.4, -0.15, { turn: -9 })),
    put("press-stapler", "stapler", on("press", 0.3, -0.1, { turn: 40 })),
    put("basket", "wirebasket", near(1.9, -7.62, 180)),
    put("gate", "lectern", near(-1.1, -2.8, 180)),
    put("mailbox", "suggestionbox", near(3.05, -7.6, 180), "DEAD LETTERS"),
    // Where things get fixed properly, later.
    put("workbench", "workbench", near(-2.25, -13.25, 0)),
    put("bench-tools", "toolbox", on("workbench", -0.45, -0.1, { turn: 14 })),
    put("bench-cans", "energydrinks", on("workbench", 0.6, -0.1, { turn: -20 })),
    put("crates-3", "box", near(8.2, -13.5, -16)),
    ...litter([
      ["toolbox", 6.4, -13.5, 1.2, 8],
      ["mugstack", 7.0, -13.45, 1.2, -30],
      ["duck", 7.5, -13.35, 1.2, 200],
      ["harddisk", 7.9, -13.45, 1.2, 25],
      ["sodacan", 8.25, -13.4, 1.2, 0],
    ]),
    ...heap([
      ["box", 6.65, -2.7, 4],
      ["box", 6.9, -3.05, -11],
      ["cone", 3.8, -4.35, 0],
      ["cone", -0.3, -4.35, 30],
      ["parcel404", 3.3, -5, 24],
      ["freeparcel", 0.55, -5.3, -40],
      ["plant", -3.3, -2.75, 0],
      ["trashbin", 6.25, -12.95, 0],
      ["cablecoil", -5.6, -4.9, 40],
      ["toolbox", -4.9, -12.0, -25],
      ["ladder", -6.9, -9.05, 90],
    ]),
    put("floor-box-top", "box", stuck("floor-0", "top", 0, 0, { turn: 17 })),
  ],
  storage: [
    showing("rota", put("board", "noticeboard", wall("north", 1, 1.55))),
    hang("hoard", "bkHoard", wall("south", 0.4, 1.75)),
    hang("backup", "bkBackup", wall("east", -20.2, 1.65)),
    hang("shelf-life", "bkShelfLife", wall("south", -5.5, 2.45)),
    // The furniture that the notes name: chests of drawers, a gauge, a tray for orders.
    put("shelf", "shelf", near(-11.65, -20.1, 90)),
    put("drawers", "sideboard", near(-2.3, -14.65, 180)),
    put("drawers-2", "sideboard", near(-7.3, -16.9, 0)),
    put("gauge", "sidetable", near(-0.1, -16.8, 0)),
    put("orders", "sidetable", near(6.65, -15.85, 180)),
    put("orders-tray", "lettertray", on("orders", 0, 0, { turn: 0 })),
    put("dome", "pedestal", near(-8.7, -19.6, 25)),
    put("shelf-tape", "tapereel", on("shelf", -0.3, 0, { face: "board-2", turn: 0 })),
    put("shelf-disk", "harddisk", on("shelf", 0.25, 0, { face: "board-2", turn: 15 })),
    put("shelf-binder", "binder", on("shelf", 0.35, 0, { face: "board-1" })),
    put("shelf-books", "bookrow", on("shelf", -0.25, 0, { face: "board-1" })),
    put("shelf-server", "toolbox", on("shelf", -0.3, 0, { face: "board-0", turn: 8 })),
    put("drawer-papers", "paperstack", on("drawers-2", -0.3, 0, { turn: 14 })),
    put("drawer-plant", "deadplant", on("drawers-2", 0.35, 0)),
    put("tapes", "box", near(8.4, -21.6, -7)),
    put("tapes-2", "box", stuck("tapes", "top", 0, 0, { turn: 8 })),
    ...heap([
      ["box", -10.3, -21.2, 8],
      ["box", -9.9, -20.85, -14],
      ["box", 3.6, -21.5, 6],
      ["cables", -5.8, -20.6, 30],
      ["oldserver", -10.35, -17.15, 70],
      ["tapereel", 2.3, -20.7, 10],
      ["trashbin", -11.15, -14.75, 180],
      ["cone", 3.0, -17.3, 0],
    ]),
    put("floor-box-top", "box", stuck("floor-0", "top", 0, 0, { turn: 19 })),
    put("floor-box-top-2", "box", stuck("floor-2", "top", 0, 0, { turn: -15 })),
  ],
  operator: [
    showing("ticTacToe", put("board", "whiteboardframe", wall("south", 18.34, 1.55))),
    // The two cardboard boards over the plan chests were empty.
    hang("plans", "bkBlueprints", wall("north", 10.35, 1.85, { scale: 0.86 })),
    hang("plans-2", "daysWithout", wall("north", 13.75, 2, { scale: 0.6 })),
    hang("loop", "bkRobot", wall("west", -7.2, 1.7)),
    hang("secrets", "bkSecrets", wall("north", 19.35, 1.75, { give: 0.3 })),
    hang("arm", "bkArm", wall("east", -8.6, 1.75)),
    // The chair that must not be moved.
    put("fan", "standingfan", near(19.4, -9.6, -60)),
    put("workbench", "workbench", near(11.9, -9.6, 0)),
    put("notes", "paperstack", on("workbench", -0.5, 0.1, { turn: 6 })),
    put("bench-tools", "toolwrench", on("workbench", 0.2, -0.15, { turn: 30 })),
    put("shelf", "shelf", near(9.7, -3.1, 90)),
    put("shelf-box", "box", on("shelf", -0.2, 0, { face: "board-0", turn: 0 })),
    put("shelf-binder", "binder", on("shelf", 0.3, 0, { face: "board-1" })),
    put("shelf-disk", "harddisk", on("shelf", -0.25, 0, { face: "board-1", turn: 0 })),
    put("shelf-duck", "duck", on("shelf", 0.3, 0, { face: "board-2", turn: 20 })),
    put("shelf-router", "router", on("shelf", -0.2, 0, { face: "board-2" })),
    put("drawers", "sideboard", near(19.65, -8.5, -90)),
    ...litter([
      ["paperstack", 9.8, -11.51, 1.1, 8],
      ["mug", 11.0, -11.5, 1.1, 60],
      ["duck", 13.2, -11.5, 1.1, 180],
      ["energydrinks", 14.4, -11.55, 1.1, 10],
      ["donutbox", 9.6, -9.6, 1.1, 30],
      ["sodacan", 9.6, -10.75, 1.1, 0],
    ]),
    ...heap([
      ["box", 16.95, -2.7, -12],
      ["cone", 16.7, -6.5, 0],
      ["cablecoil", 17.0, -11.6, 30],
      ["toolbox", 11.65, -11.75, 10],
      ["trashbin", 11.65, -2.65, 0],
      ["plant", 19.5, -5.9, 0],
    ]),
    put("floor-box-top", "box", stuck("floor-0", "top", 0, 0, { turn: 14 })),
  ],
  vault: [
    put("book", "lectern", near(12.6, -12.9, 180)),
    put("extinguisher", "fireextinguisher", near(19.7, -13, -90)),
    hang("secrets", "bkSecrets", wall("south", 11.4, 1.6)),
    // What the deposit boxes did not take.
    put("boxes", "sideboard", near(10.2, -16.05, 90)),
    put("boxes-2", "sideboard", near(10, -20, 90)),
    put("case", "vitrine", near(19.2, -16.75, -90)),
    put("case-2", "vitrine", near(18.9, -19.4, -90)),
    put("doorside", "pedestal", near(14.8, -13.1, 180)),
    put("boxes-lock", "lockbox", on("boxes", -0.4, 0, { turn: 8 })),
    put("boxes-keys", "keyring", on("boxes", 0.45, 0, { turn: 30 })),
    put("boxes-2-bell", "bell", on("boxes-2", 0.35, 0)),
    put("boxes-2-stack", "paperstack", on("boxes-2", -0.1, 0, { turn: -12 })),
    ...litter([
      ["paperstack", 12.13, -15.51, 1.1, 14],
      ["candle", 13.25, -15.45, 1.1, 0],
      ["depositbox", 12.9, -15.75, 1.1, 24],
    ]),
    ...heap([
      ["box", 9.9, -21.6, 6],
      ["depositbox", 17.05, -20.7, 35],
      ["cone", 17.6, -13.6, 0],
    ]),
  ],
  controlplane: [
    showing("clubs", put("board", "noticeboard", wall("west", -8, 1.55))),
    hang("saint", "bkSaint", wall("west", -6.3, 1.75)),
    hang("command", "bkCommand", wall("east", -6.3, 1.75)),
    hang("amen", "bkAmen", wall("east", -9.9, 1.7)),
    hang("prayers", "bkPrayers", wall("west", -12.8, 1.55, { scale: 0.9 })),
    ...litter([
      ["candle", 22.75, -3.55, 0.8, 0],
      ["cactus", 22.75, -9.6, 0.8, 0],
      ["candle", 22.75, -10.3, 0.8, 0],
      ["candle", 29.55, -3.6, 0.8, 0],
      ["bonsai", 29.49, -6, 0.8, -90],
      ["candle", 29.55, -9.4, 0.8, 0],
    ]).map((f, i) => ({ ...f, name: `sill-${i}` })),
    // The booth of the toast police, and what the faithful leave.
    put("booth", "lectern", near(28.5, -12.9, -40)),
    put("offering", "suggestionbox", near(23.3, -3.4, 90), "DONATIONS"),
    put("flowers", "pedestal", near(23.25, -8.9, 90)),
    put("flowers-fern", "cactus", on("flowers", 0, 0)),
    put("flowers-2", "pedestal", near(29.05, -9, -90)),
    put("flowers-2-bonsai", "bonsai", on("flowers-2", 0, 0, { turn: -90 })),
    ...litter([
      ["candle", 24.75, -13.3, 0.6, 0],
      ["candle", 27.45, -13.3, 0.6, 0],
      ["candle", 25.6, -13.3, 1.1, 40],
      ["mug", 26.75, -13.35, 1.1, 200],
    ]),
    ...heap([
      ["candlebox", 24.7, -12.85, 0],
      ["candlebox", 27.7, -12.85, 70],
    ]),
  ],
  legacy: [
    // On the pinboard on its frame, which was bare.
    hang("board", "legacy", press([25, 1.45, -16], 180, { scale: 0.82 })),
    // What is left of the manuals, on the shelf that the room has.
    ...litter([
      ["binder", 24.55, -22.02, 0.9, 90],
      ["bookrow", 25.2, -22.02, 0.9, 0],
      ["tapereel", 24.6, -22.02, 1.4, 0],
      ["binder", 25.4, -22.02, 1.4, 90],
      ["deskphone", 25.0, -22.02, 1.9, 10],
      ["bookrow", 24.7, -22.02, 0.4, 0],
    ]).map((f, i) => ({ ...f, name: `manual-${i}` })),
    hang("wisdom", "bkLegacyWall", wall("west", -16.6, 1.65)),
    hang("graveyard", "bkGraveyard", wall("north", 26.3, 2.2, { scale: 0.8 })),
    put("tapes", "sideboard", near(28.2, -21.8, 0)),
    put("tapes-lamp", "lamp", on("tapes", -0.45, 0.02)),
    put("tapes-reel", "tapereel", on("tapes", 0.35, 0, { turn: 20 })),
    put("cables-3", "cablecoil", near(29.2, -16.2, 0)),
    put("hook", "hookrack", wall("east", -20.2, 1.8)),
    put("strip", "powerstrip", near(27.1, -18.4, 85)),
    ...litter([
      ["mug", 29.2, -18.9, 1, 30],
      ["sodacan", 29.1, -19.05, 1, 0],
    ]),
    ...heap([
      ["campchair", 26.45, -18.9, 100],
      ["oldserver", 27.15, -21.85, -60],
      ["box", 27.3, -21.55, 9],
      ["cables", 26.2, -16.0, 70],
      ["umbrella", 22.9, -19.2, 0],
    ]),
  ],
  deadend: [
    put("web", "cobweb", wall("north", 21.6, 3.2)),
    hang("warn-1", "bkWarn1", wall("west", -5.6, 1.65)),
    hang("warn-2", "bkWarn2", wall("east", -9, 1.65)),
    hang("fallen", "bkFallen", wall("east", -12, 1.7)),
    hang("warn-3", "bkWarn3", wall("east", -15.2, 1.65)),
    hang("warn-4", "bkWarn4", wall("west", -18.2, 1.65)),
    hang("lost", "bkLost", wall("east", -7, 1.6, { scale: 0.85 })),
    put("table-box", "box", drop(21.85, -6.55, 1.2, { turn: 20, give: 0.15 })),
    put("table-mug", "mug", drop(21.8, -6.1, 1.2, { turn: 60, give: 0.15 })),
    put("web-3", "cobweb", wall("east", -18, 3)),
    put("web-4", "cobweb", wall("east", -21.2, 2.7)),
    put("clock", "clock", wall("east", -5.4, 2.1)),
    ...heap([["wetfloorsign", 21.85, -4.1, 20]]),
  ],
};
