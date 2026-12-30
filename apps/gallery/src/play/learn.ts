/** The tour: a short walk through the museum in which the visitor does everything once. */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  keyLabels,
  type KeyGroup,
} from "@vektor/shell";
import type { Hour } from "../build/hours";
import { LIFT } from "../plan";
import { DETAILS } from "./hunt";

export const GAME = "gallery";
/** The painting that the tour stops at: near the way in, and a detail of the hunt is in it. */
export const FACES = "mancat";
const CAT = DETAILS.findIndex((d) => d.work === FACES);

type Name =
  | "walk"
  | "look"
  | "fast"
  | "closer"
  | "near"
  | "guide"
  | "hunt"
  | "hour"
  | "torch"
  | "floor"
  | "back";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  look: { keys: "Mouse", pad: "Right stick", touch: "Right thumb" },
  fast: { keys: "Shift", pad: "RT" },
  closer: { keys: "E", pad: "A", touch: "Look closer" },
  near: { keys: "Wheel", pad: "RT", touch: "Two fingers" },
  guide: { keys: "G", pad: "X", touch: "Listen" },
  hunt: { keys: "H", pad: "Y", touch: "Hunt" },
  hour: { keys: "N", pad: "RB", touch: "Hour" },
  torch: { keys: "F", pad: "LB", touch: "Torch" },
  floor: { keys: ["1", "2", "3", "4", "5"], touch: "The list in the lift" },
  back: { keys: "Esc", pad: "Start", touch: "Menu" },
};

export const keyGroups = (): KeyGroup[] => [
  {
    title: "Walking",
    rows: [
      { ...CAPS.walk, what: "Walk. The arrow keys work, too" },
      { ...CAPS.look, what: "Look around" },
      { ...CAPS.fast, what: "Hold it to walk faster" },
      { keys: "Space", what: "Jump" },
      { keys: "C", what: "Hold it to crouch" },
      { ...CAPS.back, what: "The menu" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
  {
    title: "Before a work",
    rows: [
      { ...CAPS.closer, what: "Look closely, and step back again. A click does it, too" },
      { ...CAPS.near, what: "Nearer, up to the brush strokes" },
      { ...CAPS.look, what: "Move over the picture, or around the sculpture" },
      { ...CAPS.guide, what: "The audio guide tells about it" },
    ],
  },
  {
    title: "The museum",
    rows: [
      { ...CAPS.hunt, what: "Eight details to be found in the pictures" },
      { ...CAPS.hour, what: "Day, evening, night" },
      { ...CAPS.torch, what: "Torch" },
      { ...CAPS.floor, keys: ["0", "–", "5"], what: "In the lift: to another place" },
    ],
  },
];

/** What the tour has to know of the visit, and where it can put the visitor. */
export interface Visit {
  readonly x: number;
  readonly z: number;
  /** Walked so far. */
  readonly metres: number;
  /** The work one stands before, and the one that is looked at closely. */
  readonly aim: string | null;
  readonly close: string | null;
  readonly distance: number;
  readonly speaking: boolean;
  readonly huntOpen: boolean;
  readonly found: ReadonlySet<number>;
  readonly hour: Hour;
  readonly torch: boolean;
  readonly inLift: boolean;
  /** Before the painting, */
  stand(): void;
  /** and close to it. */
  open(): void;
  /** Back into the visitor's own head. */
  away(): void;
}

/** Metres to walk in the first step. */
const STROLL = 6;

export function lessonSteps(v: Visit): CoachStep[] {
  let from = 0;
  let lit = false;
  const near = (): void => {
    if (v.close !== FACES) v.open();
    from = v.distance;
  };
  const toLift = (): number => Math.hypot(v.x - LIFT.at[0], v.z - LIFT.at[2]);
  return [
    {
      title: "Walk in",
      say: "The museum is yours tonight. {look} looks around. Hold {walk} and walk towards the hall.",
      begin: () => void (from = v.metres),
      done: () => (v.metres - from) / STROLL,
    },
    {
      title: "Find a painting",
      say: "Go through the big opening into the Sculpture Hall. On the wall to your right, after the second door, hangs a man with a cat. Stand before him.",
      hint: "His name appears as soon as you face him from a few steps away.",
      begin: () => v.away(),
      done: () => v.aim === FACES,
    },
    {
      title: "Look closely",
      say: "Every work can be seen from very near. {closer} brings you up to it.",
      begin() {
        v.away();
        if (v.aim !== FACES) v.stand();
      },
      done: () => v.close === FACES,
    },
    {
      title: "Up to the strokes",
      say: {
        keys: "Turn {near} to go nearer, until you see the brush strokes. Move {look} to wander over the canvas.",
        pad: "Hold {near} to go nearer, until you see the brush strokes. {look} wanders over the canvas.",
        touch:
          "Spread {near} to go nearer, until you see the brush strokes. Drag to wander over the canvas.",
      },
      begin: near,
      done: () => (from - v.distance) / (from * 0.45),
    },
    {
      title: "Listen",
      say: "{guide} starts the audio guide, and ends it. It tells about any work you stand before.",
      begin: near,
      done: () => v.speaking,
    },
    {
      title: "The hunt",
      say: "Eight small details hide in the paintings. {hunt} shows what to look for.",
      begin: near,
      done: () => v.huntOpen,
    },
    {
      title: "One of them is here",
      say: "{hunt} closes the list. Now find the cat in this painting: go near, put it in the middle and wait a moment.",
      hint: "It is on the left, a little below the middle.",
      begin: near,
      done: () => v.found.has(CAT),
    },
    {
      title: "Another hour",
      say: "{hour} lets time pass: day, evening, night. Go on until it is night. The rooms change, and so do the paintings.",
      done: () => (v.hour === "night" ? 1 : v.hour === "evening" ? 0.5 : 0),
    },
    {
      title: "The torch",
      say: "At night you carry a torch. {torch} switches it off and on.",
      begin: () => void (lit = v.torch),
      done: () => v.torch !== lit,
    },
    {
      title: "The lift",
      say: {
        keys: "{closer} steps back from the painting. Then go back to the foyer: in the wall to your right is a lift. Walk up to it and step in.",
        touch:
          "Step back from the painting. Then go back to the foyer: in the wall to your right is a lift. Walk up to it and step in.",
      },
      hint: "Its doors open by themselves when you stand before them.",
      begin: () => void (from = toLift()),
      done: () => (v.inLift ? 1 : Math.min(0.95, Math.max(0, 1 - toLift() / from))),
    },
  ];
}

export function createLesson(
  root: HTMLElement,
  v: Visit,
  keys: ReadonlySet<string>,
  on: { play(): void; leave(): void },
): Coach {
  const down =
    (...codes: string[]) =>
    (): boolean =>
      codes.some((code) => keys.has(code));
  const walk = ["KeyW", "KeyA", "KeyS", "KeyD"];
  const told = "The lift goes to five places that no museum has.";
  return createCoach(root, {
    game: GAME,
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, keys: keyLabels(walk), down: down(...walk) },
      closer: { ...CAPS.closer, down: down("KeyE") },
      guide: { ...CAPS.guide, down: down("KeyG") },
      hunt: { ...CAPS.hunt, down: down("KeyH") },
      hour: { ...CAPS.hour, down: down("KeyN") },
      torch: { ...CAPS.torch, down: down("KeyF") },
    },
    steps: lessonSteps(v),
    end: {
      keys: `${told} {floor} choose one. ? shows all keys.`,
      touch: `${told} Tap one on its list.`,
    },
    play: { text: "Go where you like", run: on.play },
    leave: on.leave,
  });
}
