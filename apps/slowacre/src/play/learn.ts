/** The lesson, on a farm of its own where the clock stands, and what the page of keys says. docs/plan/learn.md */
import { type Cap, type Coach, type CoachStep, createCoach, keyLabels, type KeyGroup } from "@vektor/shell"; // prettier-ignore
import { CROPS } from "../core/goods";
import { World } from "../core/world";
import { KEYS } from "./hands";

export const GAME = "slowacre";
/** The seed of the farm on which one learns. */
export const LESSON = 5;
type Name = "walk" | "act" | "look" | "zoom" | "seed" | "book" | "card" | "pause";
const CAPS: Readonly<Record<Name, Cap>> = {
  walk: { keys: ["W", "A", "S", "D"], pad: "Left stick", touch: "Left thumb" },
  act: { keys: "Space", pad: "A", touch: "Do" },
  look: { keys: ["Drag", "Q", "R"], pad: "Right stick", touch: "Drag sideways" },
  zoom: { keys: ["Wheel", "Z", "X"], pad: "Right stick", touch: "Drag up or down" },
  seed: { keys: "1 to 9", pad: ["LB", "RB"], touch: "Tap the belt" },
  book: { keys: "B", pad: "Y", touch: "Book" },
  card: { keys: "T", pad: "View", touch: "Camera" },
  pause: { keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
};
export const keyGroups = (): KeyGroup[] => [
  {
    title: "On the shell",
    rows: [
      { ...CAPS.walk, keys: keyLabels([KEYS.up, KEYS.left, KEYS.down, KEYS.right].map((k) => k[0])), what: "Walk, or with the arrows" }, // prettier-ignore
      { ...CAPS.act, keys: ["Space", ...keyLabels(["KeyE"])], what: "Whatever the line at the bottom says. Hold it to go on doing it" }, // prettier-ignore
      { ...CAPS.seed, what: "Choose a seed" },
    ],
  },
  {
    title: "Looking",
    rows: [
      { ...CAPS.look, what: "Look around" },
      { ...CAPS.zoom, keys: ["Wheel", ...keyLabels(["KeyZ", "KeyX"])], what: "From your boots to all of Marrow" }, // prettier-ignore
      { ...CAPS.card, what: "A postcard of what you see" },
    ],
  },
  {
    title: "Everything else",
    rows: [
      { ...CAPS.book, what: "The book: people, things, letters" },
      { ...CAPS.pause, what: "She stops, and so does the day" },
      { keys: ["?", "F1"], what: "These keys" },
    ],
  },
];

/** A farm for learning: the clock stands, there is a ripe bed and a thirsty one. */
export function lessonWorld(): World {
  const world = new World(LESSON);
  const { s } = world;
  world.wake();
  world.still = true;
  s.hour = 8.5;
  s.can = 0;
  s.plates[2]!.beds.forEach((bed, i) => {
    if (i < 8) Object.assign(bed, { crop: "marshbeet", grown: i < 4 ? CROPS.marshbeet.days : 1, wet: i >= 6 }); // prettier-ignore
  });
  s.itches = [{ x: -4.4, z: -6.4 }];
  s.finds = [];
  world.settle();
  world.events.length = 0;
  return world;
}
export interface Stage {
  readonly world: World;
  /** 0 close by, 1 all of her. */
  readonly zoom: number;
  readonly turn: number;
}

export function lessonSteps(stage: Stage): CoachStep[] {
  let [x, z, sum] = [0, 0, 0];
  const beds = () => stage.world.s.plates[2]!.beds;
  const crop = (): number => beds().filter((b) => b.crop).length;
  const wet = (): number => beds().filter((b) => b.wet).length;
  /** What a step needs is there, whatever happened before. */
  const ready = (change: () => void): void => {
    change();
    stage.world.settle();
  };
  return [
    {
      title: "Up you get",
      say: "Walk around with {walk}. The hill you slept on is a tortoise. Her name is Marrow.",
      begin() {
        sum = 0;
        ({ x, z } = stage.world.me);
      },
      done() {
        const { me } = stage.world;
        sum += Math.hypot(me.x - x, me.z - z);
        ({ x, z } = me);
        return sum / 7;
      },
    },
    {
      title: "Who carries you",
      say: "Go far out with {zoom} until you see all of her. {look} turns the picture.",
      hint: "Turn the wheel towards you, or hold the key.",
      done: () => Math.min(1, Math.max(0, (stage.zoom - 0.3) / 0.5)),
    },
    {
      title: "Harvest",
      say: "Come closer again. Before the hut lie twelve beds. Go to the red ones and hold {act}: four marshbeets are ripe.",
      hint: "The beds are towards her head, on the other side of the hut. The line at the bottom says what your hand would do.",
      begin: () =>
        ready(() => {
          beds().forEach((b, i) => {
            if (i < 4 && !(b.crop && b.grown >= CROPS.marshbeet.days)) Object.assign(b, { crop: "marshbeet", grown: CROPS.marshbeet.days, wet: false }); // prettier-ignore
          });
          sum = stage.world.count("marshbeet");
        }),
      done: () => (stage.world.count("marshbeet") - sum) / 8,
    },
    {
      title: "Sow",
      say: "The seeds are in the belt at the bottom. Hold {act} over empty beds until four are sown.",
      begin: () =>
        ready(() => {
          const { s } = stage.world;
          s.pick = "marshbeet";
          s.seeds.marshbeet = Math.max(8, s.seeds.marshbeet);
          if (crop() > 8) beds().slice(8).forEach((b) => Object.assign(b, { crop: null, grown: 0, wet: false })); // prettier-ignore
          sum = crop();
        }),
      done: () => (crop() - sum) / 4,
    },
    {
      title: "Water",
      say: "The can is empty. Fill it at the barrel beside the hut with {act}, and water four beds. Things grow at night, if they had water by day.",
      hint: "The barrel stands to the right of the hut's door, where the plans are, too.",
      begin: () =>
        ready(() => {
          const { s } = stage.world;
          s.barrel = 40;
          beds().forEach((b, i) => {
            if (!b.crop) Object.assign(b, { crop: "marshbeet", grown: 0 });
            if (b.grown >= CROPS.marshbeet.days) b.grown = 1;
            b.wet = i >= 8;
          });
          sum = wet();
        }),
      done: () => (wet() - sum) / 4,
    },
    {
      title: "An itch",
      say: "Behind the hut, bark flakes off the shell. Marrow itches there and can't reach it. Hold {act} until she sighs.",
      hint: "It is towards her tail, on her right side: a rough reddish patch.",
      begin: () =>
        ready(() => {
          const { s } = stage.world;
          if (!s.itches.length) s.itches = [{ x: -4.4, z: -6.4 }];
          s.scratched = 0;
        }),
      done: () => stage.world.s.scratched > 0,
    },
    {
      title: "A song",
      say: "Far ahead, where her neck begins, hangs a bell. Go there and sing with {act}. One song a day, scratches and good food make her trust you, and then she opens more of her shell.",
      hint: "Follow the flat stones towards her head. The map of the roads stands there, too.",
      begin() {
        stage.world.s.sung = false;
      },
      done: () => stage.world.s.sung,
    },
  ];
}

export const createLesson = (
  root: HTMLElement,
  stage: Stage,
  acts: { play(): void; leave(): void },
): Coach =>
  // prettier-ignore
  createCoach(root, {
    game: GAME,
    steps: lessonSteps(stage),
    caps: {
      ...CAPS,
      walk: { ...CAPS.walk, down: () => stage.world.me.moving },
      act: { ...CAPS.act, down: () => stage.world.input.act },
    },
    end: "The rest will come up the side in a basket: villages, neighbours, seeds. When the day is done, go to bed at the hut. Nothing here dies of being forgotten.",
    play: { text: "Begin the real farm", run: acts.play },
    leave: acts.leave,
  });
