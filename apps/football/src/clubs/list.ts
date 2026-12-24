/** The sixteen clubs. All invented: no name, crest or kit of a real club, and no colours that the big clubs of the same city wear. */

export type Hex = `#${string}`;
export type Pattern = "plain" | "stripes" | "hoops" | "halves" | "sash" | "sleeves" | "pinstripes";
export interface Kit {
  shirt: Hex;
  /** Of the pattern, and of the sleeves for `sleeves`. */
  second: Hex;
  pattern: Pattern;
  shorts: Hex;
  socks: Hex;
  /** Of numbers and names. */
  print: Hex;
}
/** The stadiums differ in shape, not only in colour: see stadium.md. */
export type Ground = "bowl" | "tight" | "canopy" | "harbour";
export interface Club {
  id: string;
  name: string;
  city: string;
  /** Three letters for the score. */
  code: string;
  stadium: { name: string; ground: Ground; seats: number };
  home: Kit;
  away: Kit;
  /** 0..1. */
  strength: number;
  /** Index in `FORMATIONS` of packages/football-wasm. */
  formation: number;
}

const kit = (
  shirt: Hex,
  second: Hex,
  pattern: Pattern,
  shorts: Hex,
  socks: Hex,
  print: Hex,
): Kit => ({ shirt, second, pattern, shorts, socks, print });
const INK: Hex = "#15181d";
const CHALK: Hex = "#f1eee6";

export const CLUBS: readonly Club[] = [
  {
    id: "lanterns",
    name: "London Lanterns",
    city: "London",
    code: "LAN",
    stadium: { name: "Lamplighter's Yard", ground: "tight", seats: 41_000 },
    home: kit("#e8a21c", INK, "sash", INK, "#e8a21c", INK),
    away: kit(CHALK, "#e8a21c", "pinstripes", CHALK, CHALK, INK),
    strength: 0.84,
    formation: 0,
  },
  {
    id: "belvedere",
    name: "Belvédère Paris",
    city: "Paris",
    code: "BEL",
    stadium: { name: "Parc du Belvédère", ground: "canopy", seats: 52_000 },
    home: kit("#9fd8c4", CHALK, "halves", "#23443c", "#9fd8c4", "#23443c"),
    away: kit("#23443c", "#9fd8c4", "plain", "#23443c", "#9fd8c4", CHALK),
    strength: 0.86,
    formation: 2,
  },
  {
    id: "verbena",
    name: "Verbena Madrid",
    city: "Madrid",
    code: "VER",
    stadium: { name: "Estadio de la Verbena", ground: "bowl", seats: 63_000 },
    home: kit("#6b3fa0", "#f08a24", "sleeves", "#6b3fa0", "#f08a24", CHALK),
    away: kit("#f08a24", "#6b3fa0", "plain", "#f08a24", "#f08a24", "#3a1f5c"),
    strength: 0.88,
    formation: 0,
  },
  {
    id: "tramuntana",
    name: "Tramuntana Barcelona",
    city: "Barcelona",
    code: "TRA",
    stadium: { name: "Camp de la Tramuntana", ground: "bowl", seats: 58_000 },
    home: kit("#0f7f86", "#e7d3a1", "hoops", "#0f7f86", "#e7d3a1", CHALK),
    away: kit("#e7d3a1", "#0f7f86", "plain", "#e7d3a1", "#0f7f86", "#0b4a4e"),
    strength: 0.87,
    formation: 0,
  },
  {
    id: "isar",
    name: "Isar München",
    city: "Munich",
    code: "ISA",
    stadium: { name: "Isarstadion", ground: "canopy", seats: 55_000 },
    home: kit("#1f5a38", CHALK, "sleeves", CHALK, "#1f5a38", CHALK),
    away: kit(CHALK, "#1f5a38", "sash", "#1f5a38", CHALK, "#1f5a38"),
    strength: 0.87,
    formation: 2,
  },
  {
    id: "spree",
    name: "Spree Berlin",
    city: "Berlin",
    code: "SPR",
    stadium: { name: "Kraftwerk an der Spree", ground: "tight", seats: 38_000 },
    home: kit("#3a3f47", "#d7f03c", "pinstripes", "#3a3f47", "#d7f03c", "#d7f03c"),
    away: kit("#d7f03c", "#3a3f47", "plain", "#3a3f47", "#d7f03c", INK),
    strength: 0.79,
    formation: 3,
  },
  {
    id: "navigli",
    name: "Navigli Milano",
    city: "Milan",
    code: "NAV",
    stadium: { name: "Arena dei Navigli", ground: "tight", seats: 47_000 },
    home: kit("#e9a7b4", "#7a1f3a", "stripes", "#7a1f3a", "#7a1f3a", INK),
    away: kit("#7a1f3a", "#e9a7b4", "plain", "#7a1f3a", "#e9a7b4", CHALK),
    strength: 0.84,
    formation: 1,
  },
  {
    id: "aurelia",
    name: "Aurelia Roma",
    city: "Rome",
    code: "AUR",
    stadium: { name: "Stadio Aurelia", ground: "bowl", seats: 51_000 },
    home: kit("#c9643a", CHALK, "hoops", CHALK, "#c9643a", "#40200f"),
    away: kit(CHALK, "#c9643a", "sleeves", "#c9643a", CHALK, "#8d3f1e"),
    strength: 0.82,
    formation: 3,
  },
  {
    id: "grachten",
    name: "Grachten Amsterdam",
    city: "Amsterdam",
    code: "GRA",
    stadium: { name: "De Sluis", ground: "harbour", seats: 36_000 },
    home: kit("#1c2f55", "#f36f21", "hoops", "#1c2f55", "#f36f21", CHALK),
    away: kit("#f36f21", "#1c2f55", "plain", CHALK, "#f36f21", "#1c2f55"),
    strength: 0.8,
    formation: 0,
  },
  {
    id: "farol",
    name: "Farol Lisboa",
    city: "Lisbon",
    code: "FAR",
    stadium: { name: "Estádio do Farol", ground: "harbour", seats: 44_000 },
    home: kit("#f4d44d", "#1e5fa8", "halves", "#1e5fa8", "#f4d44d", INK),
    away: kit("#1e5fa8", "#f4d44d", "plain", "#1e5fa8", "#1e5fa8", "#f4d44d"),
    strength: 0.81,
    formation: 1,
  },
  {
    id: "bogaz",
    name: "Boğaz İstanbul",
    city: "Istanbul",
    code: "BOG",
    stadium: { name: "Boğaz Stadı", ground: "harbour", seats: 49_000 },
    home: kit("#17a3a1", "#f2665b", "sash", CHALK, "#17a3a1", CHALK),
    away: kit("#f2665b", CHALK, "sleeves", "#f2665b", CHALK, CHALK),
    strength: 0.8,
    formation: 2,
  },
  {
    id: "prater",
    name: "Prater Wien",
    city: "Vienna",
    code: "PRA",
    stadium: { name: "Am Riesenrad", ground: "canopy", seats: 33_000 },
    home: kit("#b3202c", CHALK, "stripes", INK, "#b3202c", INK),
    away: kit(INK, "#b3202c", "pinstripes", INK, INK, CHALK),
    strength: 0.74,
    formation: 1,
  },
  {
    id: "orloj",
    name: "Orloj Praha",
    city: "Prague",
    code: "ORL",
    stadium: { name: "Stadion Orloj", ground: "tight", seats: 29_000 },
    home: kit("#14213d", "#c8a24a", "sleeves", "#14213d", "#c8a24a", "#c8a24a"),
    away: kit("#c8a24a", "#14213d", "plain", "#14213d", "#c8a24a", "#14213d"),
    strength: 0.75,
    formation: 1,
  },
  {
    id: "havnen",
    name: "Havnen København",
    city: "Copenhagen",
    code: "HAV",
    stadium: { name: "Havneparken", ground: "harbour", seats: 31_000 },
    home: kit("#bfe3f2", "#d3423a", "hoops", "#22364a", "#bfe3f2", "#22364a"),
    away: kit("#d3423a", "#bfe3f2", "plain", "#d3423a", "#d3423a", CHALK),
    strength: 0.76,
    formation: 0,
  },
  {
    id: "glafka",
    name: "Glafka Athina",
    city: "Athens",
    code: "GLA",
    stadium: { name: "Marmaro", ground: "bowl", seats: 40_000 },
    home: kit("#7d8450", CHALK, "sash", CHALK, "#7d8450", CHALK),
    away: kit("#c9ccd1", "#7d8450", "stripes", "#7d8450", "#c9ccd1", INK),
    strength: 0.75,
    formation: 2,
  },
  {
    id: "looms",
    name: "Manchester Looms",
    city: "Manchester",
    code: "LOO",
    stadium: { name: "Weavers' Lane", ground: "tight", seats: 45_000 },
    home: kit("#5b6b7c", "#e0b13a", "pinstripes", CHALK, "#5b6b7c", CHALK),
    away: kit("#e0b13a", "#5b6b7c", "halves", "#5b6b7c", "#e0b13a", INK),
    strength: 0.85,
    formation: 0,
  },
];

export function clubOf(id: string): Club {
  const club = CLUBS.find((c) => c.id === id);
  if (!club) throw new RangeError(`no club ${id}`);
  return club;
}
