/** Keeps the "auto" slot: at every new month, and when the page is hidden. */
import { type City, Stat } from "@vektor/wayleave-wasm";
import type { Shelf, Slot, SlotId } from "./store";

type Sim = Pick<City, "stats" | "save" | "refresh">;
type Page = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export interface AutosaveOptions {
  name: string | (() => string);
  /** A data URL of the city as it looks now. */
  picture?: () => string | undefined;
  page?: Page;
}

/** The city as it is now, for any slot. Throws only if the sim does. */
export function snapshot(city: Sim, slot: SlotId, name: string, picture?: string): Slot {
  const bytes = city.save();
  // Saving may have moved the sim's memory, and the old view of the numbers with it.
  city.refresh();
  const { stats } = city;
  return {
    slot,
    name,
    day: stats[Stat.day]!,
    people: stats[Stat.people]!,
    money: stats[Stat.money]!,
    when: Date.now(),
    ...(picture === undefined ? {} : { picture }),
    bytes,
  };
}

export function createAutosave(
  city: Sim,
  store: Shelf,
  { name, picture, page = globalThis.document }: AutosaveOptions,
) {
  const monthNow = (): number => Math.floor(city.stats[Stat.day]! / 30);
  let month = monthNow();
  const save = (): void => {
    let shot: string | undefined;
    try {
      shot = picture?.();
    } catch {
      // A save without a picture is still a save.
    }
    try {
      const title = typeof name === "function" ? name() : name;
      void store.set(snapshot(city, "auto", title, shot)).catch(() => {});
    } catch {
      // The game goes on; next month is another try.
    }
  };
  const hidden = (): void => {
    if (page.visibilityState === "hidden") save();
  };
  page.addEventListener("visibilitychange", hidden);
  return {
    update(): void {
      const now = monthNow();
      if (now === month) return;
      month = now;
      save();
    },
    dispose(): void {
      page.removeEventListener("visibilitychange", hidden);
    },
  };
}
