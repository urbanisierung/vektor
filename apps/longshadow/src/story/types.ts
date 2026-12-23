/**
 * The form of everything that is said. Owner: the `story` session, which also writes the talks beside this file
 * and shows them. The sim knows only the flags.
 */
import { type Flag, Hour } from "@vektor/longshadow-wasm";

/** A number from `Flag` or `Told`, plus an index for those that stand for several. */
export type FlagId = (typeof Flag)[keyof typeof Flag] | number;
export type HourId = (typeof Hour)[keyof typeof Hour];

/** Everything given must hold. */
export interface When {
  has?: readonly FlagId[];
  not?: readonly FlagId[];
  /** At least one of them. */
  any?: readonly FlagId[];
  /** At least `least` of the `of` flags from `first`. Several must all hold. */
  count?: readonly (readonly [first: FlagId, of: number, least: number])[];
  /** The light stands at one of these hours. */
  hours?: readonly HourId[];
  /** Tam's lamp burns, or does not. */
  lamp?: boolean;
}

export interface Choice {
  /** What Tam says or does. */
  text: string;
  when?: When;
  /** Id of the next node; none ends the talk. */
  to?: string;
  /** Tam puts out her lamp. */
  covers?: true;
}

export interface Node {
  /** One bubble each. Short: at most two lines of 60 characters. */
  say: readonly string[];
  /** Default: the person. "" for what Tam sees. */
  who?: string;
  /** Set when the node has been read. */
  sets?: readonly FlagId[];
  choices?: readonly Choice[];
  to?: string;
  /** Tam puts out her lamp when it has been read. */
  covers?: true;
}

/** Metres in the world, and which way they look (radians, 0 along -z, growing to the left). `place`: index of `Place`. */
export interface Spot {
  place: number;
  at: readonly [x: number, z: number];
  yaw: number;
  /** Metres above the sea, for floors and towers: only heard and read from within 3 m of it. */
  y?: number;
}

export interface Talk {
  person: string;
  /** Where the person stands: the first spot whose `when` holds. None: not in the valley now. */
  spots: readonly (Spot & { when?: When })[];
  /** Held, while this holds, until a lamp reaches them. */
  held?: When;
  /** The first entry whose `when` holds. */
  start: readonly { when?: When; node: string }[];
  nodes: Readonly<Record<string, Node>>;
}

/** Said from afar or thought, without a key: when it holds, once. Tam can walk on. */
export interface Voice {
  who: string;
  when: When;
  /** Only within `reach` metres of this spot. */
  near?: Spot & { reach: number };
  say: readonly string[];
  /** The first one marks it as heard, so it must be asked for by nothing else but it. */
  sets: readonly FlagId[];
}

/** Something to read: letters, signs, plates, reports. */
export interface Note {
  id: string;
  title: string;
  spot: Spot;
  when?: When;
  say: readonly string[];
  sets?: readonly FlagId[];
}

/** The journal: what Tam knows and what she promised. Never where to go. */
export interface Page {
  title: string;
  /** All lines whose `when` holds, in order. */
  lines: readonly { when: When; text: string }[];
  /** Struck through from then on. */
  done?: When;
}
