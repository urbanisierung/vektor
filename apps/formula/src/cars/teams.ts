/**
 * Ten teams: colours, patterns, numbers. `play` reads this for its tower and menus. The names are those of `src/names`. Colours are sRGB. Told apart by brightness and pattern too, not only by hue: teams.test.ts.
 */
import { TEAMS as NAMES } from "../names";
import { HELMETS } from "../play/store";

export type Pattern =
  | "blade"
  | "split"
  | "waterline"
  | "leaf"
  | "zebra"
  | "hoops"
  | "bands"
  | "spine"
  | "skirt"
  | "chevron";
export interface Team {
  readonly name: string;
  /** Main colour, second, third (rims, small things). */
  readonly colors: readonly [string, string, string];
  readonly pattern: Pattern;
  /** 0.12 lacquer, 0.5 matte. */
  readonly rough: number;
  readonly numbers: readonly [number, number];
  /** What is written on it, the largest first. */
  readonly sponsors: readonly [string, string, string];
  /** Two drivers: helmet's ground colour and its pattern's two. */
  readonly helmets: readonly [Helmet, Helmet];
}
export interface Helmet {
  readonly colors: readonly [string, string, string];
  readonly style: 0 | 1 | 2 | 3 | 4;
}
const helmet = (style: Helmet["style"], ...colors: [string, string, string]): Helmet => ({
  colors,
  style,
});

export const TEAMS: readonly Team[] = [
  {
    name: NAMES[0].name,
    colors: ["#35148c", "#ff7a14", "#f5f1ff"],
    pattern: "blade",
    rough: 0.16,
    numbers: [8, 41],
    sponsors: ["QUELLBROOK", "NIMBREL", "OTTERY"],
    helmets: [
      helmet(0, "#ff7a14", "#ffffff", "#35148c"),
      helmet(3, "#f5f1ff", "#35148c", "#18b7c9"),
    ],
  },
  {
    name: NAMES[1].name,
    colors: ["#f3f4f2", "#14264f", "#f2b01e"],
    pattern: "split",
    rough: 0.18,
    numbers: [12, 67],
    sponsors: ["KESTROVA", "PALLIDINE", "BRIMSOLE"],
    helmets: [
      helmet(1, "#14264f", "#f2b01e", "#ffffff"),
      helmet(2, "#e9462f", "#ffffff", "#14264f"),
    ],
  },
  {
    name: NAMES[2].name,
    colors: ["#a8381f", "#f1e4c8", "#1d1a18"],
    pattern: "waterline",
    rough: 0.2,
    numbers: [5, 28],
    sponsors: ["TOVAQ", "MARROWBY", "FENNIQUE"],
    helmets: [
      helmet(4, "#f1e4c8", "#a8381f", "#1d1a18"),
      helmet(0, "#1e7f78", "#f1e4c8", "#a8381f"),
    ],
  },
  {
    name: NAMES[3].name,
    colors: ["#2a9d74", "#07231d", "#ffffff"],
    pattern: "leaf",
    rough: 0.18,
    numbers: [19, 90],
    sponsors: ["HEXALUME", "DRUMLOW", "ORVESSA"],
    helmets: [
      helmet(2, "#0b342d", "#8adcbb", "#ffffff"),
      helmet(1, "#ffffff", "#f06a8a", "#0b342d"),
    ],
  },
  {
    name: NAMES[4].name,
    colors: ["#f4c20a", "#121212", "#d9d9d6"],
    pattern: "zebra",
    rough: 0.17,
    numbers: [3, 52],
    sponsors: ["ZIBELINE", "COBBLEWREN", "SUNDREL"],
    helmets: [
      helmet(3, "#121212", "#f4c20a", "#ffffff"),
      helmet(4, "#2f6fe0", "#f4c20a", "#121212"),
    ],
  },
  {
    name: NAMES[5].name,
    colors: ["#eceeea", "#86c60a", "#3a3f44"],
    pattern: "hoops",
    rough: 0.16,
    numbers: [24, 77],
    sponsors: ["VELLICHOR", "QUELLBROOK", "NIMBREL"],
    helmets: [
      helmet(1, "#86c60a", "#ffffff", "#3a3f44"),
      helmet(0, "#3a3f44", "#86c60a", "#ffffff"),
    ],
  },
  {
    name: NAMES[6].name,
    colors: ["#111216", "#e3127a", "#c9ccd2"],
    pattern: "bands",
    rough: 0.42,
    numbers: [13, 66],
    sponsors: ["OTTERY", "KESTROVA", "PALLIDINE"],
    helmets: [
      helmet(2, "#e3127a", "#111216", "#ffffff"),
      helmet(4, "#c9ccd2", "#111216", "#e3127a"),
    ],
  },
  {
    name: NAMES[7].name,
    colors: ["#3f97de", "#fff0d2", "#46261a"],
    pattern: "spine",
    rough: 0.18,
    numbers: [31, 9],
    sponsors: ["BRIMSOLE", "TOVAQ", "MARROWBY"],
    helmets: [
      helmet(0, "#fff3dd", "#55aeea", "#46261a"),
      helmet(3, "#46261a", "#ffb23e", "#55aeea"),
    ],
  },
  {
    name: NAMES[8].name,
    colors: ["#560d28", "#f2a5b4", "#ffe9c9"],
    pattern: "skirt",
    rough: 0.2,
    numbers: [16, 84],
    sponsors: ["FENNIQUE", "HEXALUME", "DRUMLOW"],
    helmets: [
      helmet(4, "#560d28", "#f2a5b4", "#ffffff"),
      helmet(2, "#ffe9c9", "#560d28", "#3f7fd0"),
    ],
  },
  {
    name: NAMES[9].name,
    colors: ["#7d858c", "#f23c14", "#15171a"],
    pattern: "chevron",
    rough: 0.36,
    numbers: [58, 21],
    sponsors: ["ORVESSA", "ZIBELINE", "COBBLEWREN"],
    helmets: [
      helmet(3, "#f23c14", "#ffffff", "#15171a"),
      helmet(1, "#15171a", "#7d858c", "#f23c14"),
    ],
  },
];
/** The player's car: a team with the number (0: the team's) and the helmet (-1: the team's) of the garage. */
export const dressed = (team: number, number: number, helm: number): Team => {
  const it = TEAMS[team]!;
  const ground = HELMETS[helm];
  const [ink, trim] = ground && isDark(ground) ? ["#f4f2f8", it.colors[1]] : ["#15131c", "#ffffff"];
  const worn = ground ? helmet((helm % 5) as Helmet["style"], ground, ink!, trim!) : it.helmets[0];
  return {
    ...it,
    numbers: number ? [number, number] : it.numbers,
    helmets: [worn, ground ? worn : it.helmets[1]],
  };
};
const isDark = (hex: string): boolean =>
  [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16), 0) < 384;

/** The camera over the airbox and the plate behind the number: what differs in every team. */
export const SEATS = ["#111111", "#f7ea48"] as const;

export interface Compound {
  readonly name: string;
  readonly color: string;
  /** Shape of its marks on the tyre, for whoever does not see the colour. */
  readonly strokes: number;
  readonly cover: number;
}
/** In the order of `Compound` in crates/formula. Our own colours and shapes. */
export const COMPOUNDS: readonly Compound[] = [
  { name: "Soft", color: "#ff5d8f", strokes: 2, cover: 0.82 },
  { name: "Medium", color: "#22c7d6", strokes: 4, cover: 0.6 },
  { name: "Hard", color: "#f0e2bd", strokes: 12, cover: 0.42 },
  { name: "Damp", color: "#a6e22e", strokes: 6, cover: 0.5 },
  { name: "Wet", color: "#ff9a2e", strokes: 24, cover: 0.45 },
];
