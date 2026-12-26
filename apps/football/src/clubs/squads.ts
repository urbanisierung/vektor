/** Who plays for a club: names from `people`, everything else rolled once from the club and the place in the squad. */
import { FORMATIONS, SKILLS, type Skills, SQUAD, type TeamSheet } from "@vektor/football-wasm";
import type { Club } from "./list";
import { COACHES, NAMES } from "./people";

export type Position =
  | "GK"
  | "LB"
  | "CB"
  | "RB"
  | "DM"
  | "CM"
  | "AM"
  | "LM"
  | "RM"
  | "LW"
  | "RW"
  | "ST";
export type Style =
  | "shot-stopper"
  | "sweeper-keeper"
  | "stopper"
  | "ball-player"
  | "overlapper"
  | "defender"
  | "anchor"
  | "ball-winner"
  | "box-to-box"
  | "playmaker"
  | "shadow-striker"
  | "dribbler"
  | "speedster"
  | "crosser"
  | "poacher"
  | "target-man";

export interface Footballer {
  /** On the shirt. */
  name: string;
  number: number;
  skills: Skills;
  /** For face, hair, build: the same person always looks the same. */
  seed: number;
  first: string;
  age: number;
  position: Position;
  style: Style;
  star: boolean;
}

/** Numbers 0..1 from a text and a count, the same everywhere. */
export function chance(text: string, n: number): number {
  let h = 2_166_136_261 ^ n;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16_777_619);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

type Skill = Exclude<keyof Skills, "keeping" | "height" | "left">;
type Lift = Partial<Record<Skill, number>>;

/** In the order of the formation's slots. */
const SHAPES: Readonly<Record<(typeof FORMATIONS)[number], string>> = {
  "4-3-3": "GK LB CB CB RB DM CM CM LW ST RW",
  "4-4-2": "GK LB CB CB RB LM CM CM RM ST ST",
  "4-2-3-1": "GK LB CB CB RB DM DM LW AM RW ST",
  "3-5-2": "GK CB CB CB LM CM DM CM RM ST ST",
};
const BENCH: readonly Position[] = ["GK", "CB", "RB", "CM", "AM", "LW", "ST"];

interface Role {
  /** Shortest and tallest, metres. */
  tall: readonly [number, number];
  numbers: readonly number[];
  /** Above or below the player's level. */
  lift: Lift;
  styles: readonly Style[];
}
const back: Lift = {
  pace: 0.05,
  stamina: 0.07,
  crossing: 0.03,
  tackling: 0.05,
  finishing: -0.2,
  power: -0.06,
  heading: -0.05,
};
const wide: Lift = {
  pace: 0.1,
  acceleration: 0.1,
  dribbling: 0.08,
  crossing: 0.07,
  strength: -0.1,
  tackling: -0.2,
  heading: -0.12,
};
const ROLES: Readonly<Record<Position, Role>> = {
  GK: {
    tall: [1.85, 2.0],
    numbers: [1, 13, 12, 22],
    styles: ["shot-stopper", "sweeper-keeper"],
    lift: {
      pace: -0.18,
      acceleration: -0.05,
      dribbling: -0.25,
      crossing: -0.3,
      finishing: -0.4,
      tackling: -0.25,
      jumping: 0.08,
      positioning: 0.06,
    },
  },
  CB: {
    tall: [1.83, 1.96],
    numbers: [4, 5, 3, 15, 24],
    styles: ["stopper", "ball-player"],
    lift: {
      strength: 0.08,
      tackling: 0.12,
      heading: 0.1,
      jumping: 0.07,
      positioning: 0.07,
      dribbling: -0.14,
      crossing: -0.18,
      finishing: -0.22,
      pace: -0.04,
    },
  },
  LB: { tall: [1.7, 1.85], numbers: [3, 12, 23], styles: ["overlapper", "defender"], lift: back },
  RB: { tall: [1.7, 1.85], numbers: [2, 22, 14], styles: ["overlapper", "defender"], lift: back },
  DM: {
    tall: [1.76, 1.91],
    numbers: [6, 16, 25],
    styles: ["anchor", "ball-winner"],
    lift: {
      strength: 0.05,
      stamina: 0.05,
      tackling: 0.1,
      positioning: 0.08,
      passing: 0.03,
      finishing: -0.14,
      crossing: -0.1,
      pace: -0.04,
    },
  },
  CM: {
    tall: [1.72, 1.88],
    numbers: [8, 6, 16, 18],
    styles: ["box-to-box", "playmaker"],
    lift: {
      stamina: 0.08,
      passing: 0.09,
      vision: 0.07,
      control: 0.05,
      finishing: -0.07,
      heading: -0.07,
    },
  },
  AM: {
    tall: [1.68, 1.84],
    numbers: [10, 20, 21],
    styles: ["playmaker", "shadow-striker"],
    lift: {
      control: 0.09,
      passing: 0.08,
      vision: 0.1,
      dribbling: 0.07,
      tackling: -0.2,
      strength: -0.08,
      heading: -0.1,
    },
  },
  LM: {
    tall: [1.7, 1.83],
    numbers: [11, 17, 27],
    styles: ["crosser", "speedster"],
    lift: { ...wide, stamina: 0.08, tackling: -0.06 },
  },
  RM: {
    tall: [1.7, 1.83],
    numbers: [7, 17, 26],
    styles: ["crosser", "speedster"],
    lift: { ...wide, stamina: 0.08, tackling: -0.06 },
  },
  LW: {
    tall: [1.68, 1.83],
    numbers: [11, 17, 19],
    styles: ["dribbler", "speedster", "crosser"],
    lift: wide,
  },
  RW: {
    tall: [1.68, 1.83],
    numbers: [7, 19, 21],
    styles: ["dribbler", "speedster", "crosser"],
    lift: wide,
  },
  ST: {
    tall: [1.74, 1.94],
    numbers: [9, 10, 18, 29],
    styles: ["poacher", "target-man", "speedster"],
    lift: {
      finishing: 0.13,
      power: 0.09,
      positioning: 0.06,
      acceleration: 0.04,
      tackling: -0.28,
      crossing: -0.14,
      vision: -0.04,
    },
  },
};
const TRAITS: Readonly<Record<Style, Lift>> = {
  "shot-stopper": { jumping: 0.05 },
  "sweeper-keeper": { pace: 0.1, passing: 0.08 },
  stopper: { tackling: 0.04, strength: 0.04, passing: -0.05 },
  "ball-player": { passing: 0.09, control: 0.06, strength: -0.04 },
  overlapper: { pace: 0.04, crossing: 0.07, tackling: -0.04 },
  defender: { tackling: 0.05, positioning: 0.04, crossing: -0.05 },
  anchor: { positioning: 0.06, pace: -0.05 },
  "ball-winner": { tackling: 0.06, stamina: 0.04, vision: -0.05 },
  "box-to-box": { stamina: 0.07, tackling: 0.05 },
  playmaker: { passing: 0.06, vision: 0.06, strength: -0.05 },
  "shadow-striker": { finishing: 0.1, positioning: 0.06 },
  dribbler: { dribbling: 0.07, control: 0.05, crossing: -0.04 },
  speedster: { pace: 0.08, acceleration: 0.06, strength: -0.05 },
  crosser: { crossing: 0.09 },
  poacher: { finishing: 0.05, positioning: 0.07, strength: -0.05 },
  "target-man": { heading: 0.17, strength: 0.14, jumping: 0.1, pace: -0.09 },
};

const played = SKILLS.filter((s): s is Skill => s !== "keeping" && s !== "height" && s !== "left");
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const split = (full: string): { first: string; name: string } => {
  const at = full.indexOf(" ");
  return { first: full.slice(0, at), name: full.slice(at + 1) };
};

export function coachOf(club: Club): { first: string; name: string } {
  return split(COACHES[club.id]!);
}

/** The two of the ten outfield starters who shine: one up front, one behind. */
function starsOf(club: Club): readonly number[] {
  return [7 + Math.floor(chance(club.id, 9001) * 4), 1 + Math.floor(chance(club.id, 9002) * 6)];
}

export function squadOf(club: Club): readonly Footballer[] {
  const names = NAMES[club.id]!.split(",");
  const shape = SHAPES[FORMATIONS[club.formation]!].split(" ") as Position[];
  const stars = starsOf(club);
  const taken = new Set<number>();
  const squad = Array.from({ length: SQUAD }, (_, i): Footballer => {
    const roll = (k: number): number => chance(club.id, i * 64 + k);
    const position = i < shape.length ? shape[i]! : BENCH[i - shape.length]!;
    const role = ROLES[position];
    const style = role.styles[Math.floor(roll(50) * role.styles.length)]!;
    const star = stars.includes(i);
    let number = role.numbers.find((n) => !taken.has(n)) ?? 28;
    while (taken.has(number)) number++;
    taken.add(number);

    const level = club.strength - (i > 10 ? 0.06 : 0) + (star ? 0.05 : 0);
    const skills = {} as Skills;
    played.forEach((skill, k) => {
      const lift = (role.lift[skill] ?? 0) + (TRAITS[style][skill] ?? 0);
      // A star is best at what his position asks for.
      skills[skill] = level + lift * 0.9 + (star && lift > 0 ? 0.03 : 0) + 0.1 * (roll(k) - 0.5);
    });
    skills.keeping = position === "GK" ? clamp(club.strength + (i === 0 ? 0.03 : -0.08)) : 0.1;
    const [low, high] = role.tall;
    const tall = style === "target-man" ? 0.5 + roll(40) / 2 : roll(40);
    skills.height = Math.round((low + (high - low) * tall) * 100) / 100;
    const leftish = position === "LB" || position === "LM" || position === "LW";
    // The left one of the centre backs is often left-footed.
    const share = leftish ? 0.8 : position === "CB" && shape[i - 1] !== "CB" ? 0.6 : 0.14;
    skills.left = roll(41) < share ? 1 : 0;

    return {
      ...split(names[i]!),
      number,
      skills,
      seed: Math.floor(roll(42) * 2 ** 31),
      age: (i > 11 ? 17 : 19) + Math.floor(roll(43) * (i > 11 ? 14 : position === "GK" ? 18 : 16)),
      position,
      style,
      star,
    };
  });

  // Shift everybody so that the outfield starters are exactly as strong as their club.
  const eleven = squad.slice(1, 11);
  const raw = eleven.reduce((sum, p) => sum + played.reduce((a, s) => a + p.skills[s], 0), 0);
  const shift = club.strength - raw / (eleven.length * played.length);
  for (const p of squad) for (const s of played) p.skills[s] = clamp(p.skills[s] + shift);
  return squad;
}

export function sheetOf(club: Club): TeamSheet {
  return {
    plan: { formation: club.formation, pressing: 0.5, width: 0.5, direct: 0.5, line: 0.5 },
    squad: squadOf(club).map((p) => p.skills),
  };
}
