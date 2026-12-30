/** Whether the player plays, looks at the menu or at the title, and the cities that come and go. */
import type { City } from "@vektor/wayleave-wasm";
import { createAutosave, snapshot } from "./saves/autosave";
import { pack, unpack, type SaveData } from "./saves/file";
import type { Handoff } from "./scenario/handoff";
import type { Shelf, Slot, SlotId } from "./saves/store";

export interface Deps {
  city: Pick<City, "stats" | "versions" | "refresh" | "save" | "load" | "act">;
  session: { paused: boolean };
  store: Shelf;
  /** Another city stands there now: forget what was known of the last. */
  fresh(): void;
  /** Starts behind the title: nothing is saved until the player has chosen. */
  titled: boolean;
  /** What the city is called, if it came with a name. */
  name?: string;
  /** The latest picture of the city. */
  picture?: () => string | undefined;
  /** Tells one land from another, see `landKey`. */
  land?: () => number;
  /** Carries the city over a reload, because it stands on another land than the one drawn. */
  carry?: (handoff: Handoff) => boolean;
  page?: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
}

export type GameState = ReturnType<typeof createGameState>;

const DAMAGED = "This save is damaged, so it was left alone.";

export function createGameState(deps: Deps) {
  const { city, session, store, picture } = deps;
  let name = deps.name ?? "My city";
  let titled = deps.titled;
  let wasPaused: boolean | null = null;
  let autosave: ReturnType<typeof createAutosave> | undefined;
  let generation = 0;

  const watch = (): void => {
    autosave?.dispose();
    autosave = createAutosave(city, store, {
      name: () => name,
      ...(picture ? { picture } : {}),
      ...(deps.page ? { page: deps.page } : {}),
    });
  };
  const play = (): void => {
    titled = false;
    watch();
  };
  /**
   * The picture makes a tile anew when its versions differ from those it saw, and another city may
   * well bring the same ones. So they are set apart from all earlier.
   */
  const changed = (): void => {
    const apart = ++generation << 12;
    const { versions } = city;
    for (let i = 0; i < versions.length; i++) versions[i]! += apart;
    deps.fresh();
    play();
  };
  /** Puts another city in place of this one. True: the page reloads for it. */
  const another = (as: string, opening: number, before: number | undefined): boolean => {
    name = as;
    changed();
    if (!deps.land || deps.land() === before) return false;
    return deps.carry?.({ bytes: city.save(), name, opening }) ?? false;
  };
  const take = (bytes: Uint8Array, as: string): string => {
    const before = deps.land?.();
    if (!city.load(bytes)) return DAMAGED;
    another(as, 0, before);
    return "";
  };
  const snap = (slot: SlotId, shot?: string): Slot => snapshot(city, slot, name, shot);
  if (!titled) watch();

  return {
    get titled() {
      return titled;
    },
    get name() {
      return name;
    },
    /** Leaves the title with the city as it stands. */
    play,
    /** Behind the title again, or trying: nothing is saved until the player has chosen. */
    hold(): void {
      titled = true;
      autosave?.dispose();
      autosave = undefined;
    },
    month(): void {
      autosave?.update();
    },
    open(): void {
      if (wasPaused !== null) return;
      wasPaused = session.paused;
      session.paused = true;
    },
    close(): void {
      if (wasPaused === null) return;
      session.paused = wasPaused;
      wasPaused = null;
    },
    save: (slot: SlotId, shot?: string): Promise<void> => store.set(snap(slot, shot)),
    /** "" when done, else why not. */
    async load(slot: SlotId): Promise<string> {
      const found = await store.get(slot);
      return found ? take(found.bytes, found.name) : "That slot is empty.";
    },
    loadFile(data: Uint8Array): string {
      const read = unpack(data);
      return read.ok ? take(read.save.bytes, read.save.name) : read.why;
    },
    data: (shot?: string): SaveData => snap("auto", shot),
    file: (shot?: string): Uint8Array<ArrayBuffer> => pack(snap("auto", shot)),
    async latest(): Promise<Slot | undefined> {
      return (await store.list()).toSorted((a, b) => b.when - a.when)[0];
    },
    slots: (): Promise<Slot[]> => store.list(),
    /** Scenario 0 is free play on `map`. True: the page reloads for its land. */
    begin(what: { scenario: number; map?: number; rich?: boolean; name: string }): boolean {
      const { scenario, map = 1, rich = false } = what;
      const before = deps.land?.();
      city.act({ do: "begin", scenario, map, rich });
      return another(what.name, scenario, before);
    },
  };
}
