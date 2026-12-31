/** What the display shows, as signals: written five times a second at most, read by the components. */
import { signal } from "@preact/signals-react";
import type { About } from "@vektor/wayleave-wasm";
import type { Numbers } from "../data";
import type { Council } from "../council";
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
export const card = signal<About | null>(null);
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
/** The books, read while the City panel is open. */
export const council = signal<Council | null>(null);
export const past = signal<readonly { title: string; values: number[] }[]>([]);
/** Fires, storms and floods of free play. Null: not known, the sim does not say. */
export const disasters = signal<boolean | null>(null);
/** Which page of the City panel. */
export const tab = signal<"money" | "services" | "lines" | "policies" | "past">("money");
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
/** The lesson is on: the story waits with what it has to say. */
export const learning = signal(false);
/** The page of keys is open: a dialog would lie over it. */
export const keys = signal(false);
/** Why the last thing was refused. */
export const why = signal("");

export interface Actions {
  panel(next: typeof panel.value): void;
  tax(zone: number, percent: number): void;
  policy(number: number, on: boolean): void;
  borrow(size: number): void;
  repay(loan: number): void;
  budget(of: number, percent: number): void;
  /** Changes a line of buses or trams. No vehicles: it goes. */
  line(row: { id: number; kind: number; vehicles: number; fare: number }): void;
  disasters(on: boolean): void;
  view(next: number): void;
  openMenu(): void;
  closeMenu(): void;
  page(next: typeof page.value): void;
  /** The latest save, from the title. */
  resume(): void;
  /** Scenario 0 is free play on `map`. */
  /** The lesson, in First Street. */
  learn(): void;
  /** The page of keys. */
  keys(): void;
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
  photo(): void;
  settings(next: Settings): void;
  pick(tool: Tool): void;
  ways(next: Partial<Ways>): void;
  undo(): void;
  speed(speed: number): void;
  close(): void;
  /** Opens the City panel at a page. */
  city(tab: "money" | "policies"): void;
  /** To where a line of news happened. */
  go(x: number, z: number): void;
}
