/** What the page knows of the story. Plain data that crosses the worker's border. */
import type { CharacterId, Line, PageId, Place } from "@vektor/incidents";
import type { Right } from "../building/plan";

export type Phase =
  /** No incident: walk, read, talk. */
  | "roam"
  /** Another cluster is being made, see `progress`. */
  | "loading"
  /** The next problem breaks, time runs faster. */
  | "breaking"
  /** The player's turn. */
  | "broken"
  /** Solved, people talk about it. */
  | "solved"
  /** The last problem is solved: time for the postmortem. */
  | "done";

export interface Score {
  hints: number;
  commands: number;
  /** Commands of the authors' solution. */
  par: number;
  /** Seconds on shift, without pauses. */
  seconds: number;
  /** Healthy things that were broken at the end of a problem, such as "console/deployment/mailer". */
  harmed: string[];
}

/** 1 for solving it, 1 more each for no hints, for few commands, for a calm hand. */
export const STARS = 4;
export const fewCommands = ({ commands, par }: Score): boolean => commands <= 2 * par + 5;
export const starsOf = (score: Score): number =>
  1 + Number(score.hints === 0) + Number(fewCommands(score)) + Number(score.harmed.length === 0);

export interface TalkView {
  id: string;
  with: CharacterId;
  /** What the player can say now. Empty while they answer. */
  options: { id: string; say: string }[];
  /** False for small talk, which is always there. */
  matters: boolean;
}

export interface StoryView {
  phase: Phase;
  /** 0..1 while loading. */
  progress: number;
  incident: string | null;
  /** Index into the incident's problems that can be played, see `problemsOf`. */
  problem: number;
  problems: number;
  /** Hints of this problem that were asked for. */
  hints: string[];
  hintsLeft: number;
  score: Score;
  talks: TalkView[];
  /** The pager asks for somebody to take this incident. */
  offer: string | null;
  save: Save;
  /** The problem's goal held when it broke: the player had repaired it before. */
  already?: boolean;
}

/** What is worth keeping. The page stores it and gives it back at the next start. */
export interface Save {
  /** The best result of each solved incident. */
  done: Record<string, Score>;
  /** The incident that was left in the middle. */
  current: { incident: string; problem: number; score: Score } | null;
  /** Steps done of each errand that has begun. */
  errands: Record<string, number>;
  /** The doors that Bob has opened. */
  badges: Right[];
}

/** A line of somebody, at the moment it is said. */
export interface Said extends Pick<Line, "who" | "text"> {
  /** Unique in the session, rising. */
  n: number;
  via: NonNullable<Line["via"]>;
  /** "incidents" and so on. Without it a chat line is a direct message with `dm`. */
  channel?: string;
  dm?: CharacterId;
  /** Said by the player. `who` is "you". */
  mine?: true;
  /** Seconds since midnight on the building's clock. */
  clock: number;
}

/** From the page: something the player did in the building. */
export type Deed =
  | { type: "choose"; incident: string; problem?: number }
  | { type: "say"; talk: string; option: string }
  | { type: "hint" }
  /** Makes the cluster new and breaks this problem again. */
  | { type: "reset" }
  /** Gives the incident up, or leaves after the postmortem. */
  | { type: "leave" }
  | { type: "visit"; place: Place }
  /** Stands before a closed door: Bob can be asked for its badge from now on. */
  | { type: "knock"; right: Right }
  /** Looked at a prop. */
  | { type: "find"; prop: string };

/** The page's own part of the save. */
export interface Binder {
  pages: PageId[];
}
