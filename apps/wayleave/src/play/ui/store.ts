/** What the display shows, as signals: written five times a second at most, read by the components. */
import { signal } from "@preact/signals-react";
import type { BuildingCard, Numbers } from "../data";
import type { History } from "../history";
import type { Hands, Tool } from "../hands";
import type { Line } from "../ports";
import type { TaleState } from "../scenario/read";
import { defaultSettings, type Settings } from "../saves/settings";
import type { Slot, SlotId } from "../saves/store";

export const numbers = signal<Numbers | null>(null);
export const tool = signal<Tool>({ do: "look" });
/** How the tool works. */
export type Ways = Pick<Hands, "roadWay" | "zoneWay" | "brush" | "level">;
export const ways = signal<Ways>({ roadWay: "straight", zoneWay: "brush", brush: 40, level: 0 });
/** By item: coins to build and a month. */
export const prices = signal<readonly { cost: number; upkeep: number }[]>([]);
/** Cost or reason of what lies under the pointer. */
export const says = signal("");
export const card = signal<BuildingCard | null>(null);
export const lines = signal<readonly (Line & { key: number })[]>([]);

export const settings = signal<Settings>(defaultSettings());

export const screen = signal<"title" | "menu" | "play">("play");
export const page = signal<"main" | "save" | "load" | "settings" | "free" | "scenarios">("main");
export const slots = signal<readonly Slot[]>([]);
/** What the last thing done in a menu has to say. */
export const note = signal("");

export const panel = signal<"none" | "city" | "views" | "goals">("none");
/** Percent of the five zones. */
export const taxes = signal<readonly number[]>([]);
export const history = signal<History>({ money: [], people: [] });
/** Data view shown over the city, or -1. */
export const view = signal(-1);

/** How the scenario stands; null in free play. */
export const tale = signal<TaleState | null>(null);
/** Events still to be read, the oldest first, by their number in the scenario. */
export const events = signal<readonly { key: number; n: number }[]>([]);
/** The help of the lesson's step is shown. */
export const help = signal(false);
/** Scenario whose opening is being told, or 0. */
export const opening = signal(0);
/** The ending being shown, as the sim numbers it, or 0. */
export const ending = signal(0);
export const medals = signal<Readonly<Record<number, number>>>({});
/** Why the last thing was refused. */
export const why = signal("");

export interface Actions {
  panel(next: typeof panel.value): void;
  tax(zone: number, percent: number): void;
  view(next: number): void;
  openMenu(): void;
  closeMenu(): void;
  page(next: typeof page.value): void;
  /** The latest save, from the title. */
  resume(): void;
  /** Scenario 0 is free play on `map`. */
  begin(what: { scenario: number; map?: number; rich?: boolean; name: string }): void;
  start(): void;
  playOn(): void;
  answer(question: number, answer: number): void;
  help(): void;
  read(): void;
  save(slot: number): void;
  load(slot: SlotId): void;
  toFile(): void;
  fromFile(file: File): void;
  screenshot(): void;
  settings(next: Settings): void;
  pick(tool: Tool): void;
  ways(next: Partial<Ways>): void;
  undo(): void;
  speed(speed: number): void;
  close(): void;
  /** To where a line of news happened. */
  go(x: number, z: number): void;
}
