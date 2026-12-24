/** The sixteen homes: what the same four plans are made of. */
import type { Rgb } from "@vektor/engine";
import type { Hex } from "../clubs/list";
import { linear } from "../colour";
import { brick, concrete, curtain, sheet, type Stuff } from "./kit";

export interface Home {
  /** Seats: most of them, the pattern, the letters. */
  seats: readonly [Rgb, Rgb, Rgb];
  pattern: "plain" | "blocks" | "rings" | "confetti";
  /** In the seats of the far stand. */
  word: string;
  /** Outer walls. */
  wall: Stuff;
  /** Beams, masts, railings. */
  steel: Rgb;
  /** The roof's sheet or membrane. */
  roof: Rgb;
  /** Accents, and the light on the building at night. */
  accent: Rgb;
  night: Rgb;
}
const h = (hex: Hex): Rgb => linear(hex) as Rgb;
const CHALK = h("#e9e6dd");
const INK = h("#1b1e24");

export const HOMES: Readonly<Record<string, Home>> = {
  lanterns: {
    seats: [h("#d9951a"), INK, INK],
    pattern: "blocks",
    word: "LANTERNS",
    wall: brick([0.42, 0.3, 0.17]),
    steel: h("#20242a"),
    roof: h("#3a3f45"),
    accent: h("#e8a21c"),
    night: [3.2, 1.9, 0.5],
  },
  belvedere: {
    seats: [h("#8fcab5"), h("#23443c"), h("#17332c")],
    pattern: "rings",
    word: "BELVEDERE",
    wall: curtain([0.8, 1, 0.92]),
    steel: h("#dfe5e2"),
    roof: [0.82, 0.83, 0.81],
    accent: h("#23443c"),
    night: [1.1, 2.2, 1.8],
  },
  verbena: {
    seats: [h("#6b3fa0"), h("#f08a24"), h("#f7c79a")],
    pattern: "confetti",
    word: "VERBENA",
    wall: concrete([0.62, 0.55, 0.47]),
    steel: h("#e4e1ea"),
    roof: h("#d8d5de"),
    accent: h("#f08a24"),
    night: [2.2, 0.8, 3.6],
  },
  tramuntana: {
    seats: [h("#0f7f86"), h("#e7d3a1"), h("#e7d3a1")],
    pattern: "rings",
    word: "TRAMUNTANA",
    wall: brick([0.55, 0.3, 0.18]),
    steel: h("#e7e2d4"),
    roof: h("#d9d2c0"),
    accent: h("#0f7f86"),
    night: [0.5, 2.4, 2.6],
  },
  isar: {
    seats: [h("#1f5a38"), CHALK, CHALK],
    pattern: "blocks",
    word: "ISAR",
    wall: curtain([0.85, 1, 0.9]),
    steel: h("#cfd4d2"),
    roof: [0.84, 0.85, 0.84],
    accent: h("#1f5a38"),
    night: [0.9, 2.6, 1.3],
  },
  spree: {
    seats: [h("#3a3f47"), h("#cfe63a"), h("#cfe63a")],
    pattern: "confetti",
    word: "SPREE",
    wall: brick([0.3, 0.13, 0.08]),
    steel: h("#2a2e33"),
    roof: h("#4a4f55"),
    accent: h("#d7f03c"),
    night: [2.2, 2.8, 0.4],
  },
  navigli: {
    seats: [h("#d793a1"), h("#7a1f3a"), h("#7a1f3a")],
    pattern: "blocks",
    word: "NAVIGLI",
    wall: brick([0.5, 0.24, 0.16]),
    steel: h("#5e1a2e"),
    roof: h("#c9c4bd"),
    accent: h("#7a1f3a"),
    night: [3, 1.1, 1.5],
  },
  aurelia: {
    seats: [h("#c9643a"), CHALK, CHALK],
    pattern: "rings",
    word: "AURELIA",
    wall: concrete([0.7, 0.6, 0.45]),
    steel: h("#e2dccf"),
    roof: h("#d6cdbb"),
    accent: h("#8d3f1e"),
    night: [3, 1.7, 0.8],
  },
  grachten: {
    seats: [h("#24407a"), h("#f36f21"), h("#f36f21")],
    pattern: "blocks",
    word: "GRACHTEN",
    wall: sheet(h("#24344f")),
    steel: h("#f36f21"),
    roof: h("#c8ccd0"),
    accent: h("#f36f21"),
    night: [3.4, 1.2, 0.3],
  },
  farol: {
    seats: [h("#e6c63f"), h("#1e5fa8"), h("#1e5fa8")],
    pattern: "confetti",
    word: "FAROL",
    wall: concrete([0.8, 0.78, 0.72]),
    steel: CHALK,
    roof: h("#c4583a"),
    accent: h("#1e5fa8"),
    night: [2.8, 2.2, 0.8],
  },
  bogaz: {
    seats: [h("#17a3a1"), h("#f2665b"), CHALK],
    pattern: "rings",
    word: "BOĞAZ",
    wall: curtain([0.7, 1, 1.05]),
    steel: CHALK,
    roof: h("#dfe3e4"),
    accent: h("#f2665b"),
    night: [0.5, 2.6, 2.6],
  },
  prater: {
    seats: [h("#a81f2b"), CHALK, CHALK],
    pattern: "blocks",
    word: "PRATER",
    wall: concrete([0.72, 0.7, 0.65]),
    steel: h("#8c1d26"),
    roof: [0.84, 0.83, 0.8],
    accent: h("#b3202c"),
    night: [3.2, 0.9, 0.8],
  },
  orloj: {
    seats: [h("#1b2d52"), h("#c8a24a"), h("#c8a24a")],
    pattern: "rings",
    word: "ORLOJ",
    wall: concrete([0.5, 0.42, 0.32]),
    steel: h("#20304f"),
    roof: h("#7a4030"),
    accent: h("#c8a24a"),
    night: [2.8, 1.9, 0.7],
  },
  havnen: {
    seats: [h("#a9d3e4"), h("#d3423a"), h("#22364a")],
    pattern: "blocks",
    word: "HAVNEN",
    wall: sheet(h("#8c2f28")),
    steel: h("#22364a"),
    roof: h("#30383f"),
    accent: h("#d3423a"),
    night: [1.2, 2.4, 3.2],
  },
  glafka: {
    seats: [h("#7d8450"), CHALK, CHALK],
    pattern: "plain",
    word: "GLAFKA",
    wall: concrete([0.88, 0.87, 0.83]),
    steel: CHALK,
    roof: h("#e6e4dd"),
    accent: h("#5c6338"),
    night: [2.4, 2.2, 1.7],
  },
  looms: {
    seats: [h("#5b6b7c"), h("#e0b13a"), CHALK],
    pattern: "blocks",
    word: "LOOMS",
    wall: brick([0.36, 0.12, 0.075]),
    steel: h("#2b333b"),
    roof: h("#59626b"),
    accent: h("#e0b13a"),
    night: [3, 2.1, 0.7],
  },
};
