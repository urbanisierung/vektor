/** The lobby's furniture: a reception for the people, and what those who wait leave behind. */
import { drop, floor, type Furnishing, on, put, showing, stuck, wall } from "./rules";

/** Metres of unevenness of the oak slats: what hangs before them bridges the gaps. */
const SLATS = 0.06;

export const LANDING: readonly Furnishing[] = [
  // Cloth on the concrete, above everything else.
  showing("golden", put("banner-west", "sheet", wall("west", 17.3, 5.25, { scale: 1.4, turn: 0 }))),
  showing("butter", put("banner-east", "sheet", wall("east", 17.2, 5.25, { scale: 1.4, turn: 0 }))),
  // The reception, its back to the west wall: visitors come from the entrance, on the east side.
  put("reception", "desk", floor(-5.1, 13.75, -90)),
  put("reception-2", "desk", floor(-5.1, 15.37, -90, { under: ["reception"] })),
  put("reception-chair", "officechair", floor(-6.2, 15.1, 75)),
  showing("browser", put("reception-screen", "monitor", on("reception", -0.45, 0, { turn: 12 }))),
  put("reception-keyboard", "keyboard", on("reception", -0.42, -0.24, { turn: 4 })),
  put("reception-phone", "deskphone", on("reception-2", 0.55, -0.2, { turn: -14 })),
  put("reception-bell", "bell", on("reception-2", 0.05, 0.3, { turn: 180 })),
  put("reception-tray", "lettertray", on("reception-2", -0.6, 0.12, { turn: 180 })),
  put("reception-cactus", "cactus", on("reception", 0.7, 0.3)),
  put("reception-mug", "mug", on("reception", 0.1, -0.28, { turn: 30 })),
  put("reception-candle", "candle", on("reception-2", 0.55, 0.28)),
  put("keys", "hookrack", wall("west", 15.7, 1.5)),
  put("shelf", "shelf", floor(-7.72, 14.5, 90, { spot: "shelf" })),
  put("shelf-binders", "binder", on("shelf", 0.4, 0, { face: "board-2" })),
  put("shelf-binders-2", "binder", on("shelf", 0.3, 0, { face: "board-2", turn: 5 })),
  put("shelf-books", "paperstack", on("shelf", -0.2, 0, { face: "board-2", turn: 90 })),
  put("shelf-box", "box", on("shelf", 0.2, 0, { face: "board-0", turn: 0 })),
  put("shelf-fax", "fax", on("shelf", -0.3, 0, { face: "board-0", turn: 0 })),
  put("shelf-papers", "paperstack", on("shelf", -0.3, 0, { face: "board-1", turn: 90 })),
  put("shelf-globe", "snowglobe", on("shelf", 0.2, 0, { face: "board-1" })),
  put("shelf-trophy", "trophy", on("shelf", -0.3, 0, { face: "board-3" })),
  showing("lostAndFound", put("board", "noticeboard", wall("east", 14, 1.55))),
  showing("youAreHere", put("map", "sheet", wall("east", 12.4, 1.6, { scale: 1.6, turn: 0 }))),
  showing("meeting", put("print-meeting", "sheet", wall("east", 10.9, 1.65, { scale: 1.4 }))),
  showing("survey", put("print-survey", "sheet", wall("west", 13.3, 1.7))),
  showing(
    "garland",
    put("garland", "sheet", wall("north", -0.3, 4.45, { uneven: SLATS, turn: 0, scale: 2 })),
  ),
  // Where one waits for an answer.
  put("waiting-table", "coffeetable", floor(5.2, 17.6, 90)),
  put("waiting-3", "beanbag", floor(3.9, 17.2, 70)),
  put("waiting-papers", "newspaper", on("waiting-table", -0.2, 0.05, { turn: 24 })),
  put("waiting-mug", "mug", on("waiting-table", 0.25, 0.1, { turn: 70 })),
  put("waiting-can", "sodacan", on("waiting-table", 0.35, -0.12)),
  put("waiting-cup", "yoghurt", on("waiting-table", 0.05, -0.15, { turn: 30 })),
  put("lawyers-1", "officechair", floor(3.3, 14.6, 180)),
  put("lawyers-2", "campchair", floor(4.2, 14.7, 172)),
  put("lounge-papers", "newspaper", drop(-5.75, 19.7, 0.6, { turn: 100 })),
  put("lounge-mug", "mug", drop(-5.3, 19.95, 0.6, { turn: 50 })),
  put("lounge-pizza", "pizzabox", drop(-5.35, 19.65, 0.6, { turn: 20 })),
  put("lounge-ball", "magic8ball", drop(-5.9, 20, 0.6)),
  put("lounge-plush", "plushtoaster", drop(-7.35, 19.9, 0.8, { turn: 70, uneven: 0.05 })),
  // Post that the revolving door brings, and that nobody takes further.
  put("post-1", "box", floor(7.5, 19.75, -84)),
  put("post-2", "box", floor(7.45, 20.3, -98)),
  put("post-3", "box", stuck("post-1", "top", 0, 0, { turn: 12 })),
  put("post-4", "box", floor(6.95, 19.6, -70)),
  put("returned-a", "box", floor(-3.05, 2.7, 4)),
  put("returned-b", "box", stuck("returned-a", "top", 0.01, 0, { turn: -7 })),
  put("returned-c", "box", stuck("returned-b", "top", 0.01, 0, { turn: 6 })),
  put("returned-d", "box", stuck("returned-c", "top", 0, 0, { turn: -3 })),
  put("returned-e", "box", floor(-2.5, 2.75, -12)),
  put("coats", "coatstand", floor(-5.15, 21.5, 200)),
  // One queue, two ropes, nobody in it.
  put("rope", "velvetrope", floor(-3.35, 13.7, 90)),
  put("rope-2", "velvetrope", floor(-3.35, 15.6, 90)),
  put("wet", "wetfloorsign", floor(2.3, 18.6, 150)),
  put("lawyers-bags", "box", floor(5.1, 14.55, 170)),
  put("lawyers-papers", "paperstack", stuck("lawyers-bags", "top", 0, 0, { turn: 10 })),
  put("bin", "trashbin", floor(-4.4, 12.6, 0)),
  put("cone", "cone", floor(6.4, 12.6, 0)),
];
