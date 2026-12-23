/**
 * Furniture and clutter of the ground floor. Things in one row of the building stand clear of the
 * machines.
 */
import type { AreaId } from "../building/plan";
import { floor, type Furnishing, on, put, showing, stuck, wall } from "./rules";

export const GROUND: Partial<Record<AreaId, readonly Furnishing[]>> = {
  lobby: [
    // The reception, its back to the west wall: visitors come from the entrance, on the east side.
    put("keys", "hookrack", wall("west", 16.6, 1.5)),
    put("shelf", "shelf", floor(-7.72, 14.5, 90, { spot: "shelf" })),
    put("shelf-binders", "binder", on("shelf", 0.4, 0, { face: "board-2" })),
    put("shelf-books", "bookrow", on("shelf", -0.2, 0, { face: "board-2" })),
    put("shelf-box", "box", on("shelf", 0.2, 0, { face: "board-0", turn: 0 })),
    put("shelf-trophy", "trophy", on("shelf", -0.3, 0, { face: "board-3" })),
    put("shelf-duck", "duck", on("shelf", 0.35, 0, { face: "board-3", turn: 30 })),
    showing("lostAndFound", put("board", "noticeboard", wall("east", 14, 1.55))),
    put("waiting-table", "coffeetable", floor(5.2, 17.6, 90)),
    put("waiting-3", "beanbag", floor(3.9, 17.2, 70)),
    put("waiting-papers", "newspaper", on("waiting-table", -0.2, 0.05, { turn: 24 })),
    put("lawyers-1", "officechair", floor(3.3, 14.6, 180)),
    put("lawyers-2", "campchair", floor(4.2, 14.7, 172)),
  ],
  console: [
    showing("kevinsScript", put("board", "whiteboardframe", wall("north", 16, 1.55))),
    put("lodger", "sidetable", floor(11.4, 9.4, 90)),
    put("workshop", "sideboard", floor(8.8, 13, 90)),
    put("saving-1", "pedestal", floor(10.6, 17.2, 90)),
    put("saving-2", "pedestal", floor(10.6, 17.9, 90)),
    put("saving-3", "pedestal", floor(10.6, 18.6, 90)),
    put("printer", "printer", floor(24.6, 21.6, 180)),
    put("printer-paper", "box", floor(25.4, 21.8, 160)),
    put("bin", "trashbin", floor(29.35, 3.9, 0)),
    put("cables", "cables", floor(28.9, 16.2, 40)),
    put("cone", "cone", floor(16.6, 21.6, 10)),
  ],
  customers: [
    showing("menu", put("board", "noticeboard", wall("north", -18, 1.55))),
    // Gertrud's parlour behind her machines.
    put("jams", "vitrine", floor(-23.1, 19.4, -90)),
    put("phone", "lacetable", floor(-24.6, 19.4, -90)),
    put("red-phone", "deskphone", on("phone", 0, 0.05, { turn: 6 })),
    put("megacorp-notice", "lectern", floor(-20.7, 11.8, 180)),
    // The space module.
    put("orbit-box", "box", floor(-14.8, 21.8, 20)),
    put("orbit-box-2", "toolbox", floor(-14.2, 21.8, -8)),
  ],
  nodes: [
    put("shelf", "shelf", floor(-12.58, -14.47, -90, { spot: "shelf" })),
    put("shelf-tapes", "tapereel", on("shelf", -0.3, 0, { face: "board-1", turn: 0 })),
    put("shelf-tapes-2", "tapereel", on("shelf", -0.3, 0, { face: "board-2", turn: 0 })),
    put("shelf-server", "toolbox", on("shelf", 0.3, 0, { face: "board-0", turn: 3 })),
    put("shelf-disk", "harddisk", on("shelf", 0.3, 0, { face: "board-1", turn: 20 })),
    put("shelf-disk-2", "harddisk", on("shelf", 0.2, 0, { face: "board-2", turn: -10 })),
    showing("rootCauses", put("board", "whiteboardframe", wall("south", -24, 1.55))),
    put("toolbox", "toolbox", floor(-28.4, -21.6, 12)),
    put("spares", "box", floor(-14.6, -21.7, 6)),
    put("spares-2", "box", stuck("spares", "top", 0, 0.04, { turn: 9 })),
    put("bin", "trashbin", floor(-29.35, -9.6, 0)),
  ],
  spine: [
    put("plant", "plant", floor(-28.9, 1.4, 0)),
    put("plant-2", "plasticplant", floor(28.9, 1.4, 0)),
    showing("lostAndFound", put("board", "noticeboard", wall("north", 4.6, 1.97))),
    put("bench", "coffeetable", floor(-4.6, 1.6, 180)),
  ],
};
