/** The lesson: the first case, the love letter, with somebody beside you who says one thing at a time. */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  keyLabels,
  type KeyGroup,
} from "@vektor/shell";
import type { Case } from "../rules/bpmn";
import { change, go, open, type Session } from "../rules/session";

export const GAME = "happypath";

type Name =
  | "run"
  | "hop"
  | "look"
  | "zoom"
  | "next"
  | "map"
  | "undo"
  | "hint"
  | "wait"
  | "swap"
  | "back";
const CAPS: Readonly<Record<Name, Cap>> = {
  run: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Run" },
  hop: { keys: "Space", pad: "A", touch: "Hop" },
  look: { keys: ["Q", "E"], pad: "Right stick", touch: "Look" },
  zoom: { keys: "Wheel", touch: "Two fingers" },
  next: { keys: "Enter", pad: "A", touch: "Tap a sign" },
  map: { keys: "M", pad: "Y", touch: "Map" },
  undo: { keys: "U", pad: "B", touch: "Undo" },
  hint: { keys: "H", touch: "Hint" },
  wait: { keys: "T", touch: "Wait" },
  swap: { keys: "C", touch: "Change over" },
  back: { keys: "Esc", pad: "Start", touch: "Arrow at the top" },
};

export const keyGroups = (): KeyGroup[] => [
  {
    title: "The hare",
    rows: [
      { ...CAPS.run, what: "Run. The arrow keys work, too" },
      { ...CAPS.look, what: "Look around, or drag the picture" },
      { ...CAPS.zoom, what: "Closer or further away" },
      { ...CAPS.hop, what: "Hop, for joy" },
      { ...CAPS.next, what: "Run on by yourself where one way is open" },
      { keys: ["1", "2", "3"], what: "Take the first, second or third open way" },
    ],
  },
  {
    title: "The case",
    rows: [
      { ...CAPS.undo, what: "Take back a beat, as many as you like" },
      { ...CAPS.map, what: "The whole diagram. Drag a red end to draw its bridge anew" },
      { ...CAPS.hint, what: "A hint" },
      { ...CAPS.wait, what: "While there are two of you: wait a beat" },
      { ...CAPS.swap, what: "While there are two of you: lead the other one" },
      { ...CAPS.back, what: "Back to the Ministry" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

/** What the lesson has to know of the game. */
export interface Sitting {
  readonly c: Case;
  readonly session: Session;
  readonly mapped: boolean;
  set(session: Session, mapped: boolean): void;
}

const LOOSE = "f4";
const COUNTER = "counter";

export function lessonSteps(g: Sitting): CoachStep[] {
  const at = (): string => g.session.state.tokens[0]!.at;
  const stamp = (): boolean => g.session.state.bag[g.c.pool]!.includes("stamp");
  const drawn = (): boolean => g.session.state.targets[LOOSE] === COUNTER;
  /** Begins at `moves` (`!`: the loose line is drawn), unless `fits` says that one is there already. */
  const stand = (moves: readonly string[], mapped: boolean, fits: () => boolean) => (): void => {
    if (!g.session.state.over && g.mapped === mapped && fits()) return;
    let s = open(g.c);
    for (const move of moves) {
      const next =
        move === "!" ? change(g.c, s, { flow: LOOSE, to: COUNTER }) : go(g.c, s, move).session;
      if (typeof next === "string") throw new Error(next);
      s = next;
    }
    g.set(s, mapped);
  };
  const early = (): boolean => !stamp() && !drawn();
  let beat = 0;
  const undoing = stand(["f1", "f2"], false, () => early() && at() === "stamped");

  return [
    {
      title: "Run across",
      say: {
        keys: "You are a hare who carries a story. Hold {run} and run over the bridge to the sign.",
        touch:
          "You are a hare who carries a story. Push {run} and run over the bridge to the sign.",
      },
      hint: "{next} runs there by itself, too.",
      begin: stand([], false, () => early() && at() === "found"),
      done: () => at() !== "found",
    },
    {
      title: "Something to carry",
      say: "You found a letter. What you carry hangs at the top left. Each bridge takes one beat. Go on to the gate.",
      hint: "Run to the sign that says Stamped.",
      begin: stand(["f1"], false, () => early() && at() === "read"),
      done: () => at() === "stamped",
    },
    {
      title: "Take it back",
      say: "Two ways: the gate to the stairs is locked, because it wants a stamp. Nothing here is final. {undo} takes back a beat.",
      begin() {
        undoing();
        ({ beat } = g.session.state);
      },
      done() {
        const was = beat;
        ({ beat } = g.session.state);
        return beat < was;
      },
    },
    {
      title: "The open gate",
      say: "Without a stamp only one gate opens. Go back to it and take the way that says no.",
      hint: "To the gate, then on to Return to sender.",
      begin: stand(["f1"], false, () => early() && (at() === "read" || at() === "stamped")),
      done: () => at() === "back",
    },
    {
      title: "The map",
      say: "The red rope bridge leads you back to where you were: round and round for ever. Somebody drew this badly. Press {map} and look from above.",
      begin: stand(["f1", "f2", "f3"], false, () => early() && at() === "back"),
      done: () => g.mapped,
    },
    {
      title: "Draw it anew",
      say: {
        keys: "Lines that are loose have a red end. Drag it with the mouse to the Stamp counter.",
        touch: "Lines that are loose have a red end. Drag it with a finger to the Stamp counter.",
      },
      hint: "Hold the red dot, pull it over the Stamp counter and let go there.",
      begin: stand(["f1", "f2", "f3"], true, () => early() && at() === "back"),
      done: drawn,
    },
    {
      title: "Ink",
      say: "That took ink, and every case has only a little. A line that you put back gives its ink back. {map} once more and you are down again.",
      begin: stand(["f1", "f2", "f3", "!"], true, () => drawn() && at() === "back"),
      done: () => !g.mapped,
    },
    {
      title: "Fetch the stamp",
      say: "Now the red bridge leads to the counter. Run over it.",
      begin: stand(["f1", "f2", "f3", "!"], false, () => drawn() && !stamp()),
      done: stamp,
    },
    {
      title: "Bring it to Ida",
      say: "With the stamp the other gate opens. Read the signs and bring the letter to Ida. If it goes wrong, {undo} helps, and {hint} gives a hint.",
      hint: "Through yes, up the stairs, and to the door of Maro. Not into the archive.",
      begin: stand(["f1", "f2", "f3", "!", LOOSE], false, stamp),
      done: () => g.session.state.over?.good === true,
    },
  ];
}

export function createLesson(
  root: HTMLElement,
  g: Sitting,
  keys: ReadonlySet<string>,
  leave: () => void,
): Coach {
  const down =
    (...codes: string[]) =>
    (): boolean =>
      codes.some((code) => keys.has(code));
  const run = ["KeyW", "KeyA", "KeyS", "KeyD"];
  const told =
    "Every case is a diagram like this one. Later ones split you in two, ring bells and send messages.";
  return createCoach(root, {
    game: GAME,
    caps: {
      ...CAPS,
      run: {
        ...CAPS.run,
        keys: keyLabels(run),
        down: down(...run, "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"),
      },
      map: { ...CAPS.map, down: down("KeyM") },
      undo: { ...CAPS.undo, down: down("KeyU") },
    },
    steps: lessonSteps(g),
    end: { keys: `${told} ? shows all keys.`, touch: told },
    play: { text: "To the Ministry", run: leave },
    leave,
  });
}
