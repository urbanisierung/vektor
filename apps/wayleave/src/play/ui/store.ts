/** What the display shows, as signals: written five times a second at most, read by the components. */
import { signal } from "@preact/signals-react";
import type { BuildingCard, Numbers } from "../data";
import type { History } from "../history";
import type { Tool } from "../hands";
import type { Line } from "../ports";
import { defaultSettings, type Settings } from "../saves/settings";
import type { Slot, SlotId } from "../saves/store";

export const numbers = signal<Numbers | null>(null);
export const tool = signal<Tool>({ do: "look" });
/** Cost or reason of what lies under the pointer. */
export const says = signal("");
export const card = signal<BuildingCard | null>(null);
export const lines = signal<readonly (Line & { key: number })[]>([]);

export const settings = signal<Settings>(defaultSettings());

export const screen = signal<"title" | "menu" | "play">("play");
export const page = signal<"main" | "save" | "load" | "settings" | "new">("main");
export const slots = signal<readonly Slot[]>([]);
/** What the last thing done in a menu has to say. */
export const note = signal("");

export const panel = signal<"none" | "city" | "views">("none");
/** Percent of the five zones. */
export const taxes = signal<readonly number[]>([]);
export const history = signal<History>({ money: [], people: [] });
/** Data view shown over the city, or -1. */
export const view = signal(-1);

export interface Actions {
  panel(next: typeof panel.value): void;
  tax(zone: number, percent: number): void;
  view(next: number): void;
  openMenu(): void;
  closeMenu(): void;
  page(next: typeof page.value): void;
  /** The latest save, from the title. */
  resume(): void;
  found(): void;
  save(slot: number): void;
  load(slot: SlotId): void;
  toFile(): void;
  fromFile(file: File): void;
  screenshot(): void;
  settings(next: Settings): void;
  pick(tool: Tool): void;
  speed(speed: number): void;
  close(): void;
  /** To where a line of news happened. */
  go(x: number, z: number): void;
}
