/** The lesson, in an office of its own under the real rules, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, type KeyGroup } from "@vektor/shell";
import { fresh, type State } from "../core/rules";
import type { Counts } from "./play";

export const GAME = "lostproperty";
type Name = "walk" | "do" | "next" | "ring" | "show" | "bag" | "hint" | "ask" | "back";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Tap the floor" },
  do: { keys: ["Click", "Space"], pad: "A", touch: "Tap" },
  next: { keys: ["←", "→"], pad: ["LB", "RB"] },
  ring: { keys: ["Right click", "F"], pad: "X", touch: "Hold a finger on it" },
  show: { keys: "R", pad: "LT", touch: "The eye" },
  bag: { keys: ["Click", "B"], pad: "Y", touch: "Tap" },
  hint: { keys: "H", pad: "RT", touch: "The jar" },
  ask: { keys: ["Click", "1", "2", "3"], pad: ["Stick", "A"], touch: "Tap" },
  back: { keys: "Esc", pad: "B", touch: "Tap elsewhere" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "In a scene",
    rows: [
      { ...CAPS.do, what: "Walks there and does the sensible thing" },
      { keys: "Double click", touch: "Tap twice", what: "The same, in a hurry" },
      { ...CAPS.ring, what: "Look, talk, use, take, give" },
      { ...CAPS.walk, what: "Walk. What is nearest is chosen" },
      { ...CAPS.next, what: "From one thing to the next" },
      { ...CAPS.show, what: "Hold: show everything that can be used" },
    ],
  },
  {
    title: "Things and people",
    rows: [
      { ...CAPS.bag, what: "Take a thing in hand, then choose what it is for" },
      { ...CAPS.ask, what: "Ask a question" },
      { ...CAPS.do, what: "The next line, when somebody is speaking" },
      { ...CAPS.back, what: "Goodbye, or put it back" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.hint, what: "Ask the Second Thought: three steps, from a nudge to the answer" },
      { keys: "J", pad: "View", touch: "The book", what: "Journal" },
      { keys: "Esc", pad: "Start", touch: "The three lines", what: "A break" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

/** The first day, once the box has been talked about. There is a jar in the bag. */
export function lessonState(): State {
  const s = fresh("office");
  for (const f of ["begun", "second"]) s.facts.add(f);
  s.bag.push("jar");
  return s;
}
export interface Stage {
  readonly counts: Counts;
  readonly talking: boolean;
}
export function lessonSteps(stage: Stage): CoachStep[] {
  let from = 0;
  /** So many times more than when the step began. */
  const more = (what: keyof Counts, n: number): Pick<CoachStep, "begin" | "done"> => ({
    begin: () => (from = stage.counts[what]),
    done: () => Math.min(1, (stage.counts[what] - from) / n),
  });
  return [
    {
      title: "Walk",
      say: {
        keys: "This is the office, and the one in the blue coat with the scarf is you. Walk with {walk}, or click on the floor.",
        pad: "This is the office. Walk with {walk}.",
        touch: "This is the office. {walk}, and you walk there.",
      },
      ...more("walked", 1.2),
    },
    {
      title: "Do the sensible thing",
      say: {
        keys: "Point at a thing and {do}: you walk there and do what one does with it. By keys, {next} go from one to the next.",
        pad: "{next} go from one thing to the next, {do} does what one does with it.",
        touch: "{do} a thing: you walk there and do what one does with it.",
      },
      hint: "The shutters over there, or the bell on the counter.",
      ...more("usual", 1),
    },
    {
      title: "Show everything",
      say: "Hold {show}, and everything that can be used has a label. That is not cheating. It is a lost property office.",
      ...more("reveal", 1),
    },
    {
      title: "All that one can do",
      say: "{ring}: look, use, take. Everything has something to be said about it. Have a look at something that way.",
      ...more("look", 1),
    },
    {
      title: "Ask",
      say: "Talk to Mr Halt, and ask him something with {ask}. What was asked before turns pale.",
      hint: "Mr Halt is the one in uniform, by the door.",
      ...more("topic", 1),
    },
    {
      title: "Things for people",
      say: {
        keys: "There is an empty jar in your bag, at the bottom. Take it in hand with {bag}, then {do} on somebody or something.",
        pad: "{bag} goes to your bag. Take the jar with {do}, then choose something with {next} and {do} again.",
        touch:
          "There is an empty jar in your bag, at the bottom. {bag} it, then tap somebody or something.",
      },
      hint: "First say goodbye to Mr Halt: {back}. Whatever you try, nothing breaks, and nobody minds.",
      ...more("with", 1),
    },
    {
      title: "On second thought",
      say: "When you are stuck, ask the voice in the jam jar on your belt: {hint}. First it nudges, then it points, then it tells.",
      ...more("hint", 1),
    },
  ];
}
export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach =>
  createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: CAPS,
    end: "Nobody can get stuck here, and nothing is lost for good. It is a lost property office.",
    play: { text: "Begin the first day", run: acts.play },
    leave: acts.leave,
  });
