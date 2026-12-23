/** Furniture and clutter of the upper floor and the roof. */
import type { AreaId } from "../building/plan";
import { at, drop, floor, type Furnishing, on, put, showing, stuck, wall } from "./rules";
import { atDesk } from "./stage-screens";

/** In the control room: row, desk, how far right of its middle, and degrees askew. */
const KEYBOARDS = [
  ["front", 0, 0, 3],
  ["front", 1, -0.05, -4],
  ["front", 3, 0.04, 6],
  ["front", 4, 0, -2],
  ["back", 0, 0, 2],
  ["back", 1, 0.06, -5],
  ["back", 2, 0, 8],
  ["back", 3, -0.04, 0],
  ["back", 5, 0, -3],
  ["back", 6, 0.05, 4],
] as const;
/** The same, with a model first and how far towards the chair. */
const ON_CONSOLES = [
  ["mug", "front", 1, 0.36, 0.05, 40],
  ["energydrinks", "front", 3, -0.4, 0.05, 10],
  ["headset", "front", 4, 0.38, 0.12, 25],
  ["paperstack", "back", 0, 0.38, 0.14, -12],
  ["sodacan", "back", 2, 0.35, 0.05, 0],
  ["bento", "back", 4, -0.36, 0.12, 14],
  ["duck", "back", 5, 0.34, 0.08, 30],
  ["mugstack", "back", 3, 0.4, 0.05, 0],
] as const;

export const UPPER: Partial<Record<AreaId, readonly Furnishing[]>> = {
  noc: [
    // The consoles are the room's, with their screens; what lies on them is the shift's.
    ...KEYBOARDS.map(([row, desk, u, askew], i) => {
      const { x, y, z, turn } = atDesk(row, desk, u, 0.84, 0.1);
      return put(`keyboard-${i + 1}`, "keyboard", drop(x, z, y, { turn: turn + askew }));
    }),
    ...ON_CONSOLES.map(([model, row, desk, u, out, askew]) => {
      const { x, y, z, turn } = atDesk(row, desk, u, 0.84, out);
      return put(`${row}-${desk}-${model}`, model, drop(x, z, y, { turn: turn + askew }));
    }),
    put("table-phone", "deskphone", at("desk", 0.3, 0.02, { turn: -12 })),
    put("table-papers", "paperstack", at("desk", -0.35, 0, { turn: 8 })),
    put("bell", "pedestal", floor(-21.3, 3.6, 20)),
    put("bell-bell", "bell", on("bell", 0, 0, { turn: 0 })),
    put("plant", "deadplant", floor(-29.2, 13.5, 0)),
    put("beanbag", "beanbag", floor(-28.7, 3.05, 45)),
    put("printer", "printer", floor(-14.4, 13.5, 180)),
    put("printer-paper", "box", floor(-15.1, 13.7, 172)),
    put("bin", "trashbin", floor(-13.6, 13.7, 180)),
  ],
  warroom: [
    put("shelf", "shelf", floor(-29.42, 18.47, 90, { spot: "shelf" })),
    put("shelf-binder", "binder", on("shelf", 0.4, 0, { face: "board-2" })),
    put("shelf-games", "cubepuzzle", on("shelf", -0.3, 0, { face: "board-2", turn: 20 })),
    put("shelf-ball", "magic8ball", on("shelf", 0, 0, { face: "board-2" })),
    put("shelf-box", "box", on("shelf", 0, 0, { face: "board-0", turn: 0 })),
    put("shelf-trophy", "trophy", on("shelf", 0.2, 0, { face: "board-3" })),
    // On the room's own empty boards.
    showing("rootCauses", put("board", "sheet", at("whiteboard2", 0.3, 1.6, { turn: 0 }))),
    showing("agenda", put("board-2", "sheet", at("whiteboard3", 0, 1.6, { turn: 0, scale: 0.95 }))),
    put("plant", "deadplant", floor(-8.8, 14.9, 0)),
    put("bin", "trashbin", floor(-10.1, 21.7, 0)),
    put("dartboard", "dartboard", wall("east", 15.6, 1.65)),
  ],
  kitchen: [
    // On the worktop, from the fridge to the drying rack.
    put("toaster", "toaster", drop(12.05, 13.69, 1.3, { turn: 175 })),
    put("counter-mugs", "mugstack", drop(12.6, 13.78, 1.3, { turn: 150 })),
    put("coffee-machine", "coffeemachine", drop(13.02, 13.61, 1.6, { turn: 180 })),
    put("kettle", "kettle", drop(13.65, 13.72, 1.3, { turn: 160 })),
    put("sink-bottle", "waterbottle", drop(15.05, 13.88, 1.3)),
    put("rack-mug", "mug", drop(16.4, 13.7, 1.3, { turn: 200 })),
    // On the open shelves.
    put("shelf-jar", "cookiejar", drop(17.86, 3.7, 1.8, { turn: -84 })),
    put("shelf-teapot", "teapot", drop(17.86, 4.15, 1.8, { turn: -100 })),
    put("shelf-mugs", "mugstack", drop(17.86, 4.6, 1.8, { turn: -90 })),
    put("shelf-bento", "bento", drop(17.86, 5.15, 1.8, { turn: -80 })),
    put("shelf-bottle", "waterbottle", drop(17.86, 5.55, 1.8)),
    put("shelf-trophy", "trophy", drop(17.86, 4.1, 2.4, { turn: -90 })),
    showing("menu", put("board", "noticeboard", wall("north", 16.05, 1.55))),
    // What the last meeting left on the long table.
    put("table-yoghurt", "yoghurt", drop(13.9, 8.35, 1.1)),
    put("table-banana", "banana", drop(14.15, 7.6, 1.1, { turn: 60 })),
    put("table-mug", "mug", drop(12.2, 8.35, 1.1, { turn: 130 })),
    put("table-papers", "newspaper", drop(11.85, 7.65, 1.1, { turn: 100 })),
    put("table-pizza", "pizzabox", drop(12.55, 7.65, 1.1, { turn: 25 })),
    put("table-cookies", "cookiejar", drop(13.45, 8.4, 1.1, { turn: 160 })),
    put("table-mug-2", "mug", drop(14.2, 8.45, 1.1, { turn: 70 })),
    put("table-ball", "stressball", drop(13.6, 7.45, 1.1)),
    // On the bar and the little round table.
    put("bar-can", "energydrinks", drop(8.55, 5.3, 1.6, { turn: 80 })),
    showing("videocall", put("bar-laptop", "laptop", drop(8.6, 8.6, 1.5, { turn: 97 }))),
    put("bar-mug", "mug", drop(8.62, 8.15, 1.5, { turn: 30 })),
    put("flower", "cactus", drop(15.05, 4.8, 1.1)),
    put("vending", "vendingmachine", floor(8.82, 2.92, 90, { spot: "wall1" })),
    put("wet-floor", "wetfloorsign", floor(14.45, 12.35, 200)),
  ],
  desk: [
    // Your corner: the side desk next to the laptop.
    showing("chat", put("home-screen", "monitor", drop(22.95, 11.1, 1.3, { turn: 190 }))),
    put("home-keyboard", "keyboard", drop(22.9, 10.78, 1.2, { turn: 184 })),
    put("home-mouse", "mouse", drop(22.62, 10.78, 1.2, { turn: 176 })),
    // Marvin's, at the end of the island beside it. He is not in.
    showing("calendar", put("marvin-screen", "monitor", drop(21.5, 10.13, 1.3, { turn: 184 }))),
    put("marvin-keyboard", "keyboard", drop(21.5, 9.8, 1.1, { turn: 177 })),
    put("marvin-lamp", "lamp", drop(21.95, 10.12, 1.4, { turn: 200 })),
    put("marvin-army", "duckarmy", drop(21.12, 9.78, 1.1, { turn: 170 })),
    // The third desk is Kevin's, since 2021.
    showing("updater", put("third-screen", "monitor", drop(21.55, 10.47, 1.3, { turn: -5 }))),
    put("third-plant", "deadplant", drop(21.9, 10.78, 1.3)),
    // And those of people in a meeting.
    showing("editor", put("west-screen", "monitor", drop(20.35, 10.13, 1.3, { turn: 174 }))),
    put("west-keyboard", "keyboard", drop(20.3, 9.8, 1.1, { turn: 182 })),
    put("west-duck", "duck", drop(20.68, 9.8, 1.1, { turn: 150 })),
    put("west-papers", "paperstack", drop(20.0, 10.75, 1.1, { turn: 6 })),
    showing("inbox", put("west-laptop", "laptop", drop(20.4, 10.72, 1.2, { turn: -8 }))),
    showing("merge", put("north-screen", "monitor", drop(26.0, 4.73, 1.3, { turn: 183 }))),
    put("north-keyboard", "keyboard", drop(26.0, 4.4, 1.1, { turn: 178 })),
    showing("tickets", put("north-screen-2", "monitor", drop(27.2, 4.73, 1.3, { turn: 172 }))),
    put("north-keyboard-2", "keyboard", drop(27.15, 4.4, 1.1, { turn: 186 })),
    put("north-drinks", "energydrinks", drop(27.63, 4.7, 1.3, { turn: 170 })),
    showing("spreadsheet", put("north-screen-3", "monitor", drop(26.0, 5.07, 1.3, { turn: 6 }))),
    put("north-keyboard-3", "keyboard", drop(26.0, 5.42, 1.1, { turn: 2 })),
    showing("browser", put("north-screen-4", "monitor", drop(27.2, 5.07, 1.3, { turn: -7 }))),
    put("north-keyboard-4", "keyboard", drop(27.2, 5.42, 1.1, { turn: -4 })),
    put("north-mug", "mug", drop(27.6, 5.4, 1.1, { turn: 40 })),
    // On the low cabinets at the window.
    put("sill-books", "bookrow", drop(26.0, 13.75, 1.2, { turn: 180 })),
    put("sill-globe", "snowglobe", drop(26.6, 13.75, 1.2, { turn: 170 })),
    put("sill-plush", "plushtoaster", drop(27.05, 13.72, 1.2, { turn: 200 })),
    put("sill-binder", "binder", drop(22.3, 13.75, 1.2, { turn: 180 })),
    put("sill-radio", "router", drop(21.6, 13.75, 1.2, { turn: 170 })),
    put("walkway-books", "bookrow", drop(22.6, 6.19, 1.4, { turn: 0 })),
    put("bin", "trashbin", floor(24.85, 12.2, 180)),
    put("boxes", "box", floor(28.9, 2.75, 5)),
    put("boxes-2", "box", stuck("boxes", "top", 0, 0, { turn: -9 })),
  ],
  security: [
    put("board", "noticeboard", wall("north", 14.6, 1.55)),
    // Bob sits with his back to the wall. Of course.
    put("bob-chair", "officechair", floor(19.1, -4.3, -85)),
    put("badges", "sideboard", floor(11.6, -11.65, 0)),
    put("badge-printer", "printer", floor(12.75, -11.55, 0)),
    put("messenger", "fax", on("badges", 0.3, 0, { turn: 5 })),
  ],
  rooftop: [
    put("crate", "box", floor(-6.6, -13.3, 12)),
    put("crate-2", "box", floor(-6, -13.4, -6)),
    put("table", "coffeetable", floor(14.6, -12.9, 0)),
    put("chair", "campchair", floor(13.3, -12.7, 40)),
    put("plant", "plant", floor(19.3, -13.2, 0)),
    put("cone-2", "cone", floor(11.4, -10.2, 0)),
    put("cone-4", "cone", floor(11.4, -5.8, 0)),
  ],
  upper: [
    put("sideboard", "sideboard", floor(5.4, -1.6, 0)),
    put("sideboard-phone", "deskphone", on("sideboard", 0.3, 0)),
    showing("menu", put("board", "noticeboard", wall("north", 8, 1.55))),
  ],
};
