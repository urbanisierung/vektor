/** Wayleave's lesson: the hands and the eye, learned in First Street, whose own steps then go on. And its page of keys. */
import { Stat } from "@vektor/wayleave-wasm";
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  createKeysCard,
  type KeyGroup,
  type KeyRow,
  type KeysCard,
} from "@vektor/shell";
import type { Hands } from "./hands";
import type { TaleState } from "./scenario/read";

/** Where the lesson and the page of keys lie: beside #hud, which belongs to its components. */
export interface Desk {
  root: HTMLElement;
  card: KeysCard;
  /** Set by the display. */
  changed(open: boolean): void;
  learn(): void;
}
export function createDesk(): Desk {
  const root = document.createElement("div");
  root.id = "lessons";
  document.body.append(root);
  const desk: Desk = {
    root,
    changed() {},
    learn() {},
    card: createKeysCard(root, {
      groups: keyGroups,
      changed: (open) => desk.changed(open),
      learn: () => desk.learn(),
    }),
  };
  return desk;
}

/** What the steps look at. */
export interface Given {
  camera: { readonly target: ArrayLike<number>; readonly yaw: number; readonly distance: number };
  hands: Pick<Hands, "view" | "selection" | "tool"> & { undone: number };
  stats: ArrayLike<number>;
  tale(): TaleState | null;
  /** Moves the eye there. */
  go(x: number, z: number): void;
}

/** Metres over the land, radians, and e-folds nearer or farther. */
const MOVED = 500;
const TURNED = 1;
const ZOOMED = 0.7;
/** Steps of First Street, as `scenarios/first_street.rs` counts them. */
const Told = { road: 0, streets: 1, houses: 2 } as const;

const CAPS = {
  move: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "One finger" },
  turn: { keys: ["Q", "E"], pad: "Right stick", touch: "Two fingers" },
  zoom: { keys: "Wheel", pad: ["LT", "RT"], touch: "Pinch" },
  road: { keys: "1", pad: "RB", touch: "Road" },
  houses: { keys: "3", pad: "RB", touch: "Houses" },
  brush: { keys: ["[", "]"] },
  undo: { keys: ["Ctrl", "Z"], pad: "X", touch: "Undo" },
  down: { keys: "Esc", pad: "B", touch: "Done" },
  use: { keys: "Left click", pad: "A", touch: "Tap" },
} satisfies Record<string, Cap>;

const row = (what: string, cap: Cap): KeyRow => ({ what, ...cap });
const key = (what: string, ...keys: string[]): KeyRow => ({ what, keys });

export const keyGroups = (): KeyGroup[] => [
  {
    title: "The eye",
    rows: [
      row("Move over the land; or drag it", { ...CAPS.move, touch: "One finger, no tool" }),
      row("Turn", { ...CAPS.turn, touch: "Two fingers, turned" }),
      row("Steeper, flatter", { keys: ["R", "F"], pad: "Right stick" }),
      key("Turn and tilt", "Right drag"),
      row("Nearer, farther", { ...CAPS.zoom, keys: ["Wheel", "+", "-"] }),
    ],
  },
  {
    title: "The hand",
    rows: [
      row("Use the tool; ask who lives there", CAPS.use),
      key("The same, in the middle of the picture", "Space", "Enter"),
      row("Ask with a tool in the hand", { touch: "Rest a finger" }),
      row("Put the tool down, close, menu", CAPS.down),
      key("Put the tool down", "Right click"),
      row("Take back the last build", { ...CAPS.undo, touch: ["Undo", "Two fingers tap"] }),
      row("Next tool, the one before", { pad: ["RB", "LB"] }),
      row("Build what waits, or drop it", { touch: ["✓", "✕"] }),
    ],
  },
  {
    title: "Tools",
    rows: [
      key("Street", "1"),
      key("Avenue", "2"),
      key("Zones: houses, flats, shops, offices, industry", "3", "4", "5", "6", "7"),
      key("Small park", "8"),
      key("Remove", "9"),
      key("Smaller, larger brush; or Alt and the wheel", "[", "]"),
      key("Paint without pressing; roads that snap to nothing", "Shift"),
      key("Roads go over, or under", "Page up", "Page down"),
    ],
  },
  {
    title: "Everything else",
    rows: [
      row("Pause and go on", { pad: "Start" }),
      row("Faster", { pad: "Y" }),
      key("Photo mode", "P"),
      key("In photo mode: lens, hour, miniature", "[", "]", ",", ".", "T"),
      key("These keys", "?", "F1"),
    ],
  },
];

export function lessonSteps(g: Given): CoachStep[] {
  const { camera, hands } = g;
  let [x, z, yaw, far] = [0, 0, 0, 1];
  let [moved, turned, zoomed] = [0, 0, 0];
  let [undone, hurried] = [0, false];
  const look = (): void => {
    [x, z, yaw, far] = [camera.target[0]!, camera.target[2]!, camera.yaw, camera.distance];
  };
  /** A step of the story, as the sim counts it. */
  const told = (step: number): number => {
    const tale = g.tale();
    if (!tale || tale.step < step) return 0;
    return tale.step > step ? 1 : Math.min(0.99, tale.stepNow / tale.stepWant);
  };
  return [
    {
      title: "Move",
      say: {
        keys: "{move} carries you over the land. You can also grab it with the mouse and pull.",
        pad: "{move} carries you over the land.",
        touch: "{move} on the land pulls it along.",
      },
      begin() {
        moved = 0;
        look();
      },
      done() {
        moved += Math.hypot(camera.target[0]! - x, camera.target[2]! - z);
        look();
        return moved / MOVED;
      },
    },
    {
      title: "Turn and zoom",
      say: {
        keys: "{turn} turns, or drag with the right button. {zoom} takes you down to a front door or up over the valley. Try both.",
        pad: "{turn} turns, {zoom} go farther and nearer. Try both.",
        touch: "{turn} turn the land, {zoom} takes you nearer or farther. Try both.",
      },
      begin() {
        turned = zoomed = 0;
        look();
      },
      done() {
        turned += Math.abs(Math.atan2(Math.sin(camera.yaw - yaw), Math.cos(camera.yaw - yaw)));
        zoomed += Math.abs(Math.log(camera.distance / far));
        look();
        return Math.min(0.5, (0.5 * turned) / TURNED) + Math.min(0.5, (0.5 * zoomed) / ZOOMED);
      },
    },
    {
      title: "A road",
      say: {
        keys: "The highway ends in the middle of the picture. {road} takes the street: press there, pull it into the meadow, let go.",
        pad: "The highway ends in the middle of the picture. {road} takes the street, {use} begins it. Move on, {use} again.",
        touch:
          "The highway ends in the middle of the picture. Take {road}, pull it from there into the meadow, then tap ✓.",
      },
      hint: "It has to begin at the end of the highway, or nobody will find the town. Make it about 200 metres long.",
      begin() {
        const place = g.tale()?.stepPlace;
        if (place) g.go(place.x, place.z);
      },
      done: () => told(Told.road),
    },
    {
      title: "Take it back",
      say: "Anything you build can be taken back. Draw a road that you don't want, then {undo}.",
      begin: () => (undone = hands.undone),
      done: () => (hands.undone > undone ? 1 : 0),
    },
    {
      title: "Side streets",
      say: "Now two or three that turn off the first one, about a hundred metres apart. The small squares along them are plots.",
      hint: "{road} is the street. It snaps to the roads that are there, and goes on from its end until {down}.",
      done: () => told(Told.streets),
    },
    {
      title: "Houses",
      say: {
        keys: "You don't build houses, you say where they may stand. {houses} takes the zone: paint over the plots of a side street.",
        touch:
          "You don't build houses, you say where they may stand. Take {houses} and paint over the plots of a side street.",
      },
      hint: "Too small a brush? {brush} changes it. A zone needs plots, and plots need a street.",
      done: () => told(Told.houses),
    },
    {
      title: "Let time run",
      say: "At the top you stop the days or hurry them. Press 3× and wait for the first family.",
      hint: "Nobody comes? They need a street that begins at the highway, and a zone for houses along it.",
      begin: () => (hurried = false),
      done() {
        hurried ||= g.stats[Stat.speed]! > 1;
        return (hurried ? 0.5 : 0) + (g.stats[Stat.people]! > 0 ? 0.5 : 0);
      },
    },
    {
      title: "Ask a house",
      say: {
        keys: "{down} puts the tool down. Then {use} on a house: it says who lives there and what they miss.",
        pad: "{down} puts the tool down. Then {use} on a house: it says who lives there and what they miss.",
        touch: "{down} puts the tool away. Then {use} a house: it says who lives there.",
      },
      begin: () => (hands.selection = null),
      done: () => (hands.selection?.kind === "building" ? 1 : 0),
    },
    {
      title: "See what is missing",
      say: "Open Views at the top and choose Power. Dark is without, light is supplied. There is a view for everything that people miss.",
      begin: () => (hands.view = -1),
      done: () => (hands.view >= 0 ? 1 : 0),
    },
  ];
}

const TOLD =
  "The town is yours now. Its people tell you what comes next: power, water, work, shops.";

export function createLesson(
  root: HTMLElement,
  given: Given,
  on: { play(): void; leave(): void },
): Coach {
  return createCoach(root, {
    game: "wayleave",
    caps: CAPS,
    steps: lessonSteps(given),
    end: { keys: `${TOLD} ? shows all keys.`, touch: TOLD },
    play: { text: "Go on with First Street", run: on.play },
    leave: on.leave,
  });
}
