/** The texts of a scenario, in the order of its steps, goals, events and answers in crates/wayleave/src/scenarios. */
export interface Voice {
  name: string;
  /** Two or three words under the name. */
  role: string;
}
/** Who says it (a key of `voices`, "" for the narrator), and what. */
export type Line = readonly [who: string, text: string];
export interface Tale {
  title: string;
  place: string;
  /** One line for the menu. */
  about: string;
  voices: Readonly<Record<string, Voice>>;
  /** Before the first day. */
  opening: readonly Line[];
  /** Names on the map. */
  places: readonly string[];
  /** `wish` is said, `help` is shown when nothing has happened for a while: which tool, and where. */
  steps: readonly { wish: Line; help: string }[];
  /** `why` for whoever asks. In both, {now} and {want} are the numbers of the goal, {want} for the next medal. */
  goals: readonly { title: string; why: string }[];
  /** Empty for quiet events. */
  events: readonly (readonly Line[])[];
  questions: readonly {
    asks: Line;
    answers: readonly { choice: string; meaning: string; after: Line }[];
  }[];
  /** Without a medal, bronze, silver, gold, then those of `lost`. */
  endings: readonly { title: string; lines: readonly Line[] }[];
}
