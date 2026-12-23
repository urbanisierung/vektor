/**
 * The form of everything that is said. Owner: the `story` session, which also writes the talks beside this file
 * and shows them. The sim knows only the flags.
 */
import type { Flag } from "@vektor/longshadow-wasm";

/** A number from `Flag`, plus an index for those that stand for several. */
export type FlagId = (typeof Flag)[keyof typeof Flag] | number;

export interface When {
  has?: readonly FlagId[];
  not?: readonly FlagId[];
}

export interface Choice {
  text: string;
  when?: When;
  /** Id of the next node; none ends the talk. */
  to?: string;
}

export interface Node {
  /** One bubble each. Short: at most two lines of 60 characters. */
  say: readonly string[];
  who?: string;
  /** Set when the node has been read. */
  sets?: readonly FlagId[];
  choices?: readonly Choice[];
  to?: string;
}

export interface Talk {
  /** Where the person stands, and which way they look (radians). `place` is an index of `Place`. */
  person: string;
  place: number;
  at: readonly [number, number];
  yaw: number;
  /** The first entry whose `when` holds. */
  start: readonly { when?: When; node: string }[];
  nodes: Readonly<Record<string, Node>>;
}
