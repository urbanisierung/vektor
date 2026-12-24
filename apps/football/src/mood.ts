/**
 * What the supporters feel and do, from the match: one state for the picture (`fans`) and the sound (`clubs`).
 * Everything about one match follows from the match and the time, so that both agree to the beat.
 */
import type { Part, Stage } from "./part";

export interface Song {
  /** Beats a minute. */
  bpm: number;
  /** Beats after which it begins anew. */
  beats: number;
  /** Half beats on which everybody claps, or drums sound, within the first eight beats: bit 0 the first. */
  claps: number;
  does: "clap" | "jump" | "scarf" | "arms";
}
/** Four own chants per club differ in melody (`sound`), not in this. */
export const SONGS: readonly Song[] = [
  { bpm: 104, beats: 32, claps: 0b0001_0101_0001_0101, does: "clap" },
  { bpm: 132, beats: 32, claps: 0b0101_0101_0101_0101, does: "jump" },
  { bpm: 72, beats: 32, claps: 0, does: "scarf" },
  { bpm: 92, beats: 16, claps: 0b0101_0000_0000_0001, does: "arms" },
];

export interface Chant {
  /** Index in `SONGS`, or -1: silence. */
  song: number;
  /** Beats since it began, with fractions. */
  beat: number;
  /** 0..1: how much of the camp sings along; its own end is always the first. */
  share: number;
  /** `Stand` where it began. */
  stand: number;
}
export type StirKind = "none" | "goal" | "near" | "save" | "foul" | "start" | "end";
/** The last thing that made people jump up or groan. */
export interface Stir {
  kind: StirKind;
  /** The team that is glad of it: 0, 1, or 2 for both. */
  camp: number;
  /** Seconds ago. */
  since: number;
  /** On the pitch. */
  x: number;
  z: number;
  /** 0..1. */
  strength: number;
}
export interface Mood {
  /** Per camp (home, away) 0..1: how much there is to win or lose this moment. Swells with an attack. */
  readonly tension: Float32Array;
  /** Per camp -1..1: score and course of the match. */
  readonly joy: Float32Array;
  readonly chants: readonly [Chant, Chant];
  readonly stir: Stir;
  /** The wave: where its crest is, in turns clockwise from above starting at +x; `strength` 0: none. */
  readonly wave: { at: number; strength: number };
  /** Before kick-off 1, then falling: the choreography is held up. */
  readonly show: number;
  /** 0..1 of the camp that has gone home. */
  readonly left: Float32Array;
}

const chant = (stand: number): Chant => ({ song: -1, beat: 0, share: 0, stand });

export function createMood(_stage: Omit<Stage, "mood">): Mood & Part {
  return {
    tension: new Float32Array(2),
    joy: new Float32Array(2),
    chants: [chant(2), chant(3)],
    stir: { kind: "none", camp: 2, since: 99, x: 0, z: 0, strength: 0 },
    wave: { at: 0, strength: 0 },
    show: 0,
    left: new Float32Array(2),
    update() {},
  };
}
