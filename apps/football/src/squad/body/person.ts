/** Who somebody is on screen: everything that a seed decides about a body. */
import { AVERAGE, type Build, type Face, PLAIN_FACE, restPose } from "@vektor/people";
import type { Rgb } from "@vektor/engine";
import { linear } from "../../colour";
import { restFace } from "./express";
import { traits } from "./head";

/** Bodies are moulded at this height and scaled. */
export const HEIGHT = 1.8;

/** What one body shape can be; the mesh below the head is shared by all of a kind. */
export interface Kind {
  build: Partial<Build>;
  /** Sleeves end here along the arm, metres from the shoulder; 0.525 is the wrist. */
  sleeves: number;
  tucked: boolean;
  /** Upper end of the socks, metres above the ground; the knee is at 0.51. */
  socks: number;
  gloves: boolean;
  seed: number;
}
export const KINDS = [
  {
    build: { weight: 0.97, shoulders: 1.06 },
    sleeves: 0.25,
    tucked: false,
    socks: 0.45,
    gloves: false,
    seed: 11,
  },
  {
    build: { weight: 1.1, shoulders: 1.13 },
    sleeves: 0.24,
    tucked: false,
    socks: 0.44,
    gloves: false,
    seed: 23,
  },
  {
    build: { weight: 1.02, shoulders: 1.09 },
    sleeves: 0.505,
    tucked: false,
    socks: 0.45,
    gloves: false,
    seed: 37,
  },
  {
    build: { weight: 0.92, shoulders: 1.04 },
    sleeves: 0.26,
    tucked: false,
    socks: 0.4,
    gloves: false,
    seed: 41,
  },
  // Keeper, then officials.
  {
    build: { weight: 1.06, shoulders: 1.12 },
    sleeves: 0.505,
    tucked: false,
    socks: 0.45,
    gloves: true,
    seed: 53,
  },
  {
    build: { weight: 1.0, shoulders: 1.05 },
    sleeves: 0.25,
    tucked: false,
    socks: 0.44,
    gloves: false,
    seed: 61,
  },
] as const satisfies readonly Kind[];
export const KEEPER = 4;
export const OFFICIAL = 5;

export const HAIRS = [
  "shaved",
  "buzz",
  "crop",
  "fade",
  "quiff",
  "curls",
  "afro",
  "parted",
  "tail",
  "bun",
  "braids",
  "bald",
] as const;
export type HairStyle = (typeof HAIRS)[number];
export const BEARDS = ["none", "stubble", "short", "full", "moustache", "goatee"] as const;
export type BeardStyle = (typeof BEARDS)[number];

export interface Person {
  seed: number;
  kind: number;
  /** Real height against `HEIGHT`. */
  scale: number;
  face: Face;
  head: number;
  tone: Rgb;
  hair: { style: HairStyle; color: Rgb };
  beard: BeardStyle;
  iris: Rgb;
  /** 0 .. 1: 18 .. 38 years. */
  age: number;
  /** Strength of the brows, 0 .. 1. */
  brows: number;
  boots: readonly [Rgb, Rgb];
}

/** Skin of players in European leagues, light to dark, sRGB. */
const TONES = [
  "#e8c0a4",
  "#e0b192",
  "#d6a27f",
  "#c98f69",
  "#b67c56",
  "#9c6644",
  "#8a5a3f",
  "#744a35",
  "#5e3b2b",
  "#4d3126",
] as const;
const HAIR = [
  "#14100e",
  "#1d1512",
  "#2b1d15",
  "#3f2a1b",
  "#5a3d25",
  "#7d5a35",
  "#a37c4b",
  "#c49d63",
  "#7c3f1f",
] as const;
const IRIS = ["#4a2c17", "#5b3a1e", "#6d5a35", "#5f7355", "#56718c", "#71858f"] as const;
const BOOTS = [
  ["#0f1114", "#e8e8e4"],
  ["#f2f2ee", "#14161a"],
  ["#ff5a2c", "#1a1a1e"],
  ["#d6ff3a", "#20242a"],
  ["#28c4e6", "#f4f4f0"],
  ["#f13b7e", "#ffffff"],
  ["#2c3fd0", "#ffc832"],
  ["#101214", "#d8a93a"],
] as const;

/** Numbers 0..1, always the same for a seed and a count. */
export function roll(seed: number, n: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

export function personOf(
  seed: number,
  height: number,
  role: "player" | "keeper" | "official" = "player",
): Person {
  const r = (n: number): number => roll(seed, n);
  const swing = (n: number): number => (r(n) + r(n + 50) + r(n + 100)) * (2 / 3) - 1;
  const tone = Math.min(TONES.length - 1, Math.floor(r(1) ** 1.25 * TONES.length));
  const dark = tone >= 5;
  const age = role === "official" ? 0.6 + 0.4 * r(2) : r(2) * 0.85;
  // Tight curls and braids belong to some, long straight tails to others.
  const styles: readonly HairStyle[] = dark
    ? ["buzz", "fade", "fade", "crop", "afro", "curls", "braids", "shaved", "curls", "buzz", "bun"]
    : [
        "crop",
        "fade",
        "quiff",
        "parted",
        "crop",
        "curls",
        "tail",
        "bun",
        "buzz",
        "quiff",
        "parted",
      ];
  let style = styles[Math.floor(r(3) * styles.length)]!;
  if (age > 0.7 && r(4) < 0.35) style = r(5) < 0.5 ? "bald" : "shaved";
  const shade =
    tone >= 4
      ? Math.floor(r(6) * 2)
      : Math.min(HAIR.length - 1, Math.floor(r(6) ** (tone < 2 ? 0.8 : 1.5) * HAIR.length));
  const b = r(7);
  const beard: BeardStyle =
    b < 0.3
      ? "none"
      : b < 0.58
        ? "stubble"
        : b < 0.78
          ? "short"
          : b < 0.88
            ? "full"
            : b < 0.94
              ? "goatee"
              : "moustache";
  const boots = role === "official" ? BOOTS[0] : BOOTS[Math.floor(r(9) * BOOTS.length)]!;
  return {
    seed,
    kind: role === "keeper" ? KEEPER : role === "official" ? OFFICIAL : Math.floor(r(10) * KEEPER),
    scale: height / HEIGHT,
    face: {
      ...PLAIN_FACE,
      man: 0.75 + 0.35 * r(11),
      old: age * 0.32,
      jaw: swing(12),
      nose: swing(13),
      wide: swing(14) * 0.8 + (dark ? 0.7 : -0.2),
      cheeks: swing(15) * 0.8 - 0.3,
      lips: swing(16) * 0.7 + (dark ? 1 : -0.1),
      ...traits(seed),
    },
    // Tall people have no larger heads.
    head: 1 - 0.45 * (height / HEIGHT - 1) + 0.02 * swing(17),
    tone: linear(TONES[tone]!),
    hair: { style, color: linear(HAIR[shade]!) },
    beard,
    iris: linear(IRIS[dark ? Math.floor(r(18) * 2) : Math.floor(r(18) * IRIS.length)]!),
    age,
    brows: 0.4 + 0.6 * r(19),
    boots: [linear(boots[0]), linear(boots[1])],
  };
}

/** Bones of somebody as moulded, before `scale`. */
export const boneRest = (kind: number, head: number): Float32Array => {
  const rest = restPose({ ...AVERAGE, height: HEIGHT, head, ...KINDS[kind]!.build });
  restFace(rest, head);
  return rest;
};
