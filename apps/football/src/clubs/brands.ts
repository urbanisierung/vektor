/** Twelve invented firms, for the boards and the shirt fronts. */
import { at, circle, type Drawing, poly, rect, star } from "./drawing";
import { type Club, CLUBS, type Hex } from "./list";

export interface Brand {
  id: string;
  name: string;
  /** What it sells, for boards with room for a second line. */
  line: string;
  /** Of the board and of the name on it. The logo sits on `back`. */
  back: Hex;
  ink: Hex;
  logo: Drawing;
}

const brand = (
  id: string,
  name: string,
  line: string,
  back: Hex,
  ink: Hex,
  logo: Drawing,
): Brand => ({
  id,
  name,
  line,
  back,
  ink,
  logo,
});

export const BRANDS: readonly Brand[] = [
  brand("voltimo", "VOLTIMO", "charge for the road", "#141a2e", "#ffe14d", [
    { d: circle(50, 50, 40), stroke: "#ffe14d", width: 9 },
    { d: poly([58, 14, 30, 56, 48, 56, 40, 88, 72, 42, 54, 42]), fill: "#ffe14d" },
  ]),
  brand("nimbrella", "Nimbrella", "insured against weather", "#1765c0", "#ffffff", [
    { d: "M8 52C8 4 92 4 92 52Q78 40 64 52Q50 40 36 52Q22 40 8 52Z", fill: "#ffffff" },
    { d: "M50 48L50 80C50 94 30 94 30 80", stroke: "#ffffff", width: 8 },
  ]),
  brand("quokkamint", "Quokkamint", "fresh all ninety minutes", "#0e7a5f", "#d8fbe9", [
    { d: "M14 86C8 36 40 10 90 10C92 60 66 90 14 86Z", fill: "#d8fbe9" },
    { d: "M14 86C34 62 50 48 72 30M36 63L36 44M50 50L68 52", stroke: "#0e7a5f", width: 6 },
  ]),
  brand("pomplio", "Pomplio", "pressed orange", "#f36a14", "#fff6e6", [
    { d: circle(50, 55, 40), fill: "#fff6e6" },
    ...[0, 60, 120, 180, 240, 300].map((deg) => ({
      d: poly([
        ...at(50, 55, 7, deg + 30),
        ...at(50, 55, 32, deg + 8),
        ...at(50, 55, 32, deg + 52),
      ]),
      fill: "#f36a14",
    })),
    { d: "M50 16C54 4 68 2 76 6C70 16 60 20 50 16Z", fill: "#fff6e6" },
  ]),
  brand("fernwhistle", "Fernwhistle", "bank of the long view", "#f2ede1", "#24523b", [
    { d: "M50 94C48 60 52 30 68 8", stroke: "#24523b", width: 7 },
    {
      d: "M50 74Q28 74 14 56Q38 54 50 74ZM51 55Q32 52 24 34Q46 36 51 55ZM55 37Q42 30 40 14Q58 20 55 37ZM50 72Q70 72 86 54Q62 52 50 72ZM52 51Q72 48 80 30Q58 32 52 51Z",
      fill: "#24523b",
    },
  ]),
  brand("brizzowatt", "Brizzowatt", "power from the wind", "#dff3fb", "#0a5a78", [
    { d: circle(50, 40, 7), fill: "#0a5a78" },
    ...[0, 120, 240].map((deg) => ({
      d: poly([...at(50, 40, 8, deg - 60), ...at(50, 40, 38, deg), ...at(50, 40, 10, deg + 40)]),
      fill: "#0a5a78",
    })),
    { d: poly([46, 50, 54, 50, 59, 96, 41, 96]), fill: "#0a5a78" },
  ]),
  brand("marmalux", "MARMALUX", "lamps and lenses", "#3b1650", "#ffc4e1", [
    { d: star(50, 50, 46, 14, 4), fill: "#ffc4e1" },
    { d: star(50, 50, 24, 7, 4), fill: "#ffffff" },
    { d: circle(79, 21, 7), fill: "#ffc4e1" },
  ]),
  brand("tuvaroo", "Tuvaroo", "there and back by rail", "#c8102e", "#ffffff", [
    { d: "M20 16Q20 6 32 6L68 6Q80 6 80 16L80 66Q80 76 68 76L32 76Q20 76 20 66Z", fill: "#ffffff" },
    { d: rect(30, 18, 40, 22), fill: "#c8102e" },
    { d: circle(34, 60, 7) + circle(66, 60, 7), fill: "#c8102e" },
    { d: "M34 80L22 96M66 80L78 96M28 89L72 89", stroke: "#ffffff", width: 6 },
  ]),
  brand("glimmerpost", "Glimmerpost", "parcels by morning", "#ffd23f", "#1d2440", [
    { d: rect(22, 26, 70, 50), fill: "#1d2440" },
    { d: "M24 29L57 55L90 29", stroke: "#ffd23f", width: 6 },
    { d: "M4 36L14 36M2 51L14 51M6 66L14 66", stroke: "#1d2440", width: 6 },
  ]),
  brand("orbikettle", "Orbikettle", "kitchen things", "#22262b", "#ff8a5c", [
    { d: "M22 46C22 30 34 24 48 24C62 24 74 30 74 46L80 86L16 86Z", fill: "#ff8a5c" },
    { d: "M72 44L94 28M30 28C30 6 66 6 66 28", stroke: "#ff8a5c", width: 8 },
    { d: circle(48, 60, 9), fill: "#22262b" },
  ]),
  brand("snorkelby", "Snorkelby", "holidays by the sea", "#06384f", "#4fe0d0", [
    { d: circle(62, 28, 16), fill: "#ffd166" },
    {
      d: "M6 62Q20 46 34 62T62 62T94 62M6 82Q20 66 34 82T62 82T94 82",
      stroke: "#4fe0d0",
      width: 10,
    },
  ]),
  brand("zephyrine", "Zephyrine", "sparkling water", "#ffffff", "#2b59c3", [
    {
      d: "M50 6C66 32 80 48 80 66C80 83 66 95 50 95C34 95 20 83 20 66C20 48 34 32 50 6Z",
      fill: "#2b59c3",
    },
    { d: circle(40, 70, 8) + circle(60, 55, 5) + circle(56, 77, 4), fill: "#ffffff" },
  ]),
];

/** Shirt fronts: twelve clubs have a firm to themselves, four share one with a club far away. */
export function sponsorOf(club: Club): Brand {
  return BRANDS[CLUBS.findIndex((c) => c.id === club.id) % BRANDS.length]!;
}
