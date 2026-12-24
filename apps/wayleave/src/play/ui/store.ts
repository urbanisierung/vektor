/** What the display shows, as signals: written five times a second at most, read by the components. */
import { signal } from "@preact/signals-react";
import type { About } from "@vektor/wayleave-wasm";
import type { Numbers } from "../data";
import type { Council } from "../council";
import type { RoadWay, Tool, ZoneWay } from "../hands";
import type { LineCard } from "../lines";
import type { Line } from "../ports";
import type { TaleState } from "../scenario/read";
import { defaultSettings, type Settings } from "../saves/settings";
import type { Slot, SlotId } from "../saves/store";

export const numbers = signal<Numbers | null>(null);
export const tool = signal<Tool>({ do: "look" });
export const roadWay = signal<RoadWay>("straight");
export const zoneWay = signal<ZoneWay>("brush");
export const brush = signal(40);
/** The group of tools that stands open, "" none. */
export const tray = signal("");
/** Of the things, by `ITEMS`. */
export const prices = signal<readonly { cost: number; upkeep: number }[]>([]);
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
export const tab = signal<"money" | "services" | "policies" | "lines" | "past">("money");
export const lineList = signal<readonly LineCard[]>([]);
/** Data view on screen, or -1; and the one somebody asked for, which a tool may overrule. */
export const view = signal(-1);
export const asked = signal(-1);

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
  policy(number: number, on: boolean): void;
  borrow(size: number): void;
  repay(loan: number): void;
  budget(of: number, percent: number): void;
  disasters(on: boolean): void;
  /** No vehicles: the line goes. */
  line(line: LineCard, vehicles: number, fare: number): void;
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
  speed(speed: number): void;
  roadWay(way: RoadWay): void;
  zoneWay(way: ZoneWay): void;
  brush(metres: number): void;
  undo(): void;
  close(): void;
  /** Opens the City panel at a page. */
  city(tab: "money" | "policies"): void;
  /** To where a line of news happened. */
  go(x: number, z: number): void;
}
