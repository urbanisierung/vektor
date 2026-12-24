/** The commentator: short captions for the moments of a match, spoken by the browser only if switched on. */
import { chance } from "./squads";

export const MOMENTS = [
  "kickoff",
  "goal",
  "save",
  "post",
  "miss",
  "foul",
  "yellow",
  "red",
  "offside",
  "corner",
  "penalty",
  "halftime",
  "fulltime",
] as const;
export type Moment = (typeof MOMENTS)[number];
/** `player`: who did it (scorer, keeper, offender, taker). `club`: his club, for a corner or penalty the one that gets it. */
export interface Context {
  player?: string;
  club?: string;
}

export const LINES: Readonly<Record<Moment, readonly string[]>> = {
  kickoff: [
    "We are under way.",
    "The whistle goes and off we go.",
    "{club} get the ball rolling.",
    "Play begins under the lights.",
  ],
  goal: [
    "{player} scores for {club}!",
    "It is in! {player} makes no mistake.",
    "{club} have their goal, and what a moment.",
    "Goal! The net is still shaking.",
    "{player} finds the corner. Superb.",
    "That one counts, and the place erupts.",
  ],
  save: [
    "{player} keeps it out!",
    "Strong hands from {player}.",
    "Saved! That looked destined for the net.",
    "A fine stop.",
    "The keeper says no.",
  ],
  post: [
    "Off the post!",
    "The woodwork rescues them.",
    "{player} rattles the frame of the goal.",
    "So close. The bar is still humming.",
  ],
  miss: [
    "Just wide.",
    "Inches away.",
    "{player} drags it past the upright.",
    "{club} will feel that should have gone in.",
    "Over the top.",
  ],
  foul: [
    "The referee stops play.",
    "That is a free kick.",
    "{player} catches his man late.",
    "A clumsy challenge from {player}.",
  ],
  yellow: [
    "Yellow card.",
    "Into the book he goes.",
    "{player} is cautioned.",
    "A booking for {player}, who must take care now.",
  ],
  red: [
    "Red card!",
    "He is sent off.",
    "{player} has to leave the pitch.",
    "{club} are a man short.",
  ],
  offside: [
    "The flag is up.",
    "Offside.",
    "{player} went a fraction early.",
    "{club} are caught beyond the last defender.",
  ],
  corner: [
    "Corner kick.",
    "Out for a corner.",
    "{club} can load the box now.",
    "A chance to swing one in from the flag.",
  ],
  penalty: [
    "Penalty!",
    "The referee points to the spot.",
    "{club} have a penalty.",
    "{player} places the ball. Twelve yards, one keeper.",
  ],
  halftime: [
    "Half time.",
    "The first half is over.",
    "Time for a breather and a word in the dressing room.",
    "That is the break.",
  ],
  fulltime: [
    "Full time.",
    "The final whistle goes.",
    "It is all over.",
    "That is that. What an occasion.",
  ],
};

export interface Commentator {
  seed: number;
  /** Captions so far. */
  count: number;
  /** Index of the last line per moment. */
  last: Partial<Record<Moment, number>>;
}
export const newCommentator = (seed: number): Commentator => ({ seed, count: 0, last: {} });

export function caption(
  state: Commentator,
  moment: Moment,
  context: Context = {},
): { state: Commentator; text: string } {
  const lines = LINES[moment];
  const fits = lines.flatMap((line, i) => {
    const needs = line.match(/\{\w+\}/g) ?? [];
    const has = needs.every((n) => context[n.slice(1, -1) as keyof Context]);
    return has && i !== state.last[moment] ? [i] : [];
  });
  const at = fits[Math.floor(chance(`commentary|${state.seed}`, state.count) * fits.length)]!;
  const text = lines[at]!.replace(/\{(\w+)\}/g, (_, key: keyof Context) => context[key]!);
  return {
    state: { ...state, count: state.count + 1, last: { ...state.last, [moment]: at } },
    text,
  };
}

export function speak(text: string, on: boolean): void {
  if (!on || !globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance) return;
  const words = new SpeechSynthesisUtterance(text);
  words.lang = "en-GB";
  // A late caption is worse than a cut one.
  speechSynthesis.cancel();
  speechSynthesis.speak(words);
}
