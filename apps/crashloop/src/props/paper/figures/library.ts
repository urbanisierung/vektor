/** Every figure by name, and the way to draw one into a box. */
import type { Ctx, Random } from "../../types";
import type { Mood } from "./face";
import { Pen } from "./ink";
import * as animals from "./animals";
import * as beings from "./beings";
import * as creatures from "./creatures";
import * as nature from "./nature";
import * as graphs from "./graphs";
import * as people from "./people";
import * as tech from "./tech";
import * as things from "./things";
import { burntToast, donut, type Figure, toast, toaster } from "./mascot";

export const LIBRARY = {
  toaster,
  toast,
  "burnt-toast": burntToast,
  donut,
  cat: animals.cat,
  dog: animals.dog,
  duck: animals.duck,
  penguin: animals.penguin,
  fish: animals.fish,
  snail: creatures.snail,
  sloth: creatures.sloth,
  unicorn: creatures.unicorn,
  dinosaur: creatures.dinosaur,
  elephant: creatures.elephant,
  dev: people.dev,
  manager: people.manager,
  colleague: people.colleague,
  coworker: people.coworker,
  grandma: people.grandma,
  ceo: people.ceo,
  "ceo-on-plane": people.ceoPlane,
  robot: beings.robot,
  ghost: beings.ghost,
  skeleton: beings.skeleton,
  fire: tech.fire,
  smoke: tech.smoke,
  explosion: tech.explosion,
  "server-rack": tech.serverRack,
  container: tech.container,
  pod: tech.pod,
  database: tech.database,
  cloud: tech.cloud,
  pipe: tech.pipe,
  bug: tech.bug,
  laptop: tech.laptop,
  phone: tech.phone,
  pager: tech.pager,
  key: tech.key,
  lock: tech.lock,
  calendar: tech.calendar,
  clock: tech.clock,
  mug: tech.mug,
  warning: tech.warning,
  "speech-bubble": tech.speechBubble,
  "thought-bubble": tech.thoughtBubble,
  button: tech.button,
  "sweating-face": tech.sweat,
  rocket: things.rocket,
  wheel: things.wheel,
  ship: things.ship,
  iceberg: things.iceberg,
  "tree-swing": things.treeSwing,
  bridge: things.bridge,
  domino: things.domino,
  pyramid: things.pyramid,
  "house-of-cards": things.houseOfCards,
  ladder: things.ladder,
  crane: things.crane,
  balloon: things.balloon,
  trophy: things.trophy,
  medal: things.medal,
  tombstone: things.tombstone,
  crown: things.crown,
  magnet: things.magnet,
  umbrella: nature.umbrella,
  bucket: nature.bucket,
  sun: nature.sun,
  moon: nature.moon,
  volcano: nature.volcano,
  rug: nature.rug,
  path: nature.path,
  brain: nature.brain,
  "graph-up": graphs.graphUp,
  "graph-down": graphs.graphDown,
  "pie-chart": graphs.pieChart,
  venn: graphs.venn,
  map: graphs.map,
} satisfies Record<string, Figure>;
export type Name = keyof typeof LIBRARY;

export interface FigureOptions {
  mood?: Mood | undefined;
  pose?: string | undefined;
  color?: string | undefined;
  /** Mirrored, to face the other way. */
  flip?: boolean | undefined;
}

/** Draws the figure into a square of side `size` with its top left at (x, y). */
export function figure(
  c: Ctx,
  name: Name,
  x: number,
  y: number,
  size: number,
  random: Random,
  o: FigureOptions = {},
): void {
  c.save();
  c.translate(x + (o.flip ? size : 0), y);
  c.scale((o.flip ? -size : size) / 100, size / 100);
  // Small figures keep a line that can still be seen.
  const pen = new Pen(c, random, 1.5);
  const draw: Figure = LIBRARY[name];
  draw(pen, { mood: o.mood ?? "happy", pose: o.pose ?? "stand", color: o.color });
  c.restore();
}
