/** What the display shows, as signals: written five times a second at most, read by the components. */
import { signal } from "@preact/signals-react";
import type { BuildingCard, Numbers } from "../data";
import type { Tool } from "../hands";
import type { Line } from "../ports";
import { defaultSettings, type Settings } from "../saves/settings";

export const numbers = signal<Numbers | null>(null);
export const tool = signal<Tool>({ do: "look" });
/** Cost or reason of what lies under the pointer. */
export const says = signal("");
export const card = signal<BuildingCard | null>(null);
export const lines = signal<readonly (Line & { key: number })[]>([]);

export const settings = signal<Settings>(defaultSettings());

export interface Actions {
  settings(next: Settings): void;
  pick(tool: Tool): void;
  speed(speed: number): void;
  close(): void;
  /** To where a line of news happened. */
  go(x: number, z: number): void;
}
