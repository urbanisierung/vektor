/** Which card is which lamp, and how bright it is now. */
import { keyOf } from "../cards/evening";
import type { Library } from "../cards/library";
import { brightness, FOR_GOOD } from "../cards/memory";
import { type CardSet, ISLANDS, islandsOf, PER_ISLAND } from "../cards/set";
import type { FlightSim } from "../fly/flight";
import type { World } from "../world";
import { FLAME, type Shown } from "../world/lamps";
import type { Spot } from "../world/sites";

/** Gives every set that is awake its places in the sea. Whoever has one keeps it. */
export function settle(sets: readonly CardSet[], places: Map<string, number[]>): void {
  const awake = sets.filter((s) => !s.asleep);
  const taken = new Set<number>();
  for (const id of places.keys()) if (!awake.some((s) => s.id === id)) places.delete(id);
  for (const { id, cards } of awake) {
    const mine = (places.get(id) ?? []).slice(0, islandsOf(cards.length));
    places.set(
      id,
      mine.filter((p) => !taken.has(p) && taken.add(p)),
    );
  }
  for (const { id, cards } of awake) {
    const mine = places.get(id)!;
    for (let p = 0; mine.length < islandsOf(cards.length) && p < ISLANDS; p++)
      if (!taken.has(p)) {
        taken.add(p);
        mine.push(p);
      }
  }
}

export interface Isle {
  set: CardSet;
  site: number;
  /** Which of the set's islands it is. */
  part: number;
}

export interface Chart {
  readonly isles: readonly Isle[];
  /** Fits the sea to the sets. `rising`: new islands come up before one's eyes. Those that are new: their sites. */
  sync(now: number, rising: boolean): number[];
  /** Where a card's lamp stands. */
  spot(key: string): Spot | undefined;
  /** Shows a lamp as it is now; `ember`: it was missed tonight. */
  light(key: string, now: number, ember?: boolean): void;
  /** Mean brightness of a set, 0..1. */
  glow(set: CardSet, now: number): number;
  /** Lamps that burn, for the warm air over them. */
  warm(sim: FlightSim): void;
}

export function createChart(library: Library, world: World): Chart {
  const lamps = new Map<string, { site: number; place: number; shown: Shown }>();
  let isles: Isle[] = [];
  const shownOf = (key: string, now: number): Shown => ({
    glow: brightness(library.memories.get(key), now),
    ember: false,
  });
  const glow = (set: CardSet, now: number): number =>
    set.cards.reduce((s, c) => s + brightness(library.memories.get(keyOf(set, c)), now), 0) /
    (set.cards.length || 1);
  /** The sky and the lighthouse follow all sets together. */
  const whole = (now: number): void => {
    const { sets } = library;
    const cards = sets.reduce((n, s) => n + s.cards.length, 0) || 1;
    world.strength(sets.reduce((s, set) => s + glow(set, now) * set.cards.length, 0) / cards);
    world.stars.show(
      sets
        .filter((s) =>
          s.cards.every((c) => (library.memories.get(keyOf(s, c))?.stability ?? 0) >= FOR_GOOD),
        )
        .map((s) => s.id),
    );
  };
  return {
    get isles() {
      return isles;
    },
    sync(now, rising) {
      settle(library.sets, library.places);
      const before = new Map(isles.map((i) => [i.site, i]));
      isles = library.sets.flatMap((set) =>
        (library.places.get(set.id) ?? []).map((site, part): Isle => ({ set, site, part })),
      );
      const there = new Set(isles.map((i) => i.site));
      for (const site of before.keys()) if (!there.has(site)) world.hide(site);
      lamps.clear();
      const fresh: number[] = [];
      for (const { set, site, part } of isles) {
        const cards = set.cards.slice(part * PER_ISLAND, (part + 1) * PER_ISLAND);
        const shown = cards.map((c) => shownOf(keyOf(set, c), now));
        const old = before.get(site);
        if (old && old.set.id !== set.id) world.hide(site);
        const isNew = old?.set.id !== set.id;
        if (isNew) fresh.push(site);
        world.show(site, shown, rising && isNew);
        cards.forEach((c, place) =>
          lamps.set(keyOf(set, c), { site, place, shown: shown[place]! }),
        );
      }
      whole(now);
      return fresh;
    },
    spot(key) {
      const lamp = lamps.get(key);
      return lamp && world.spot(lamp.site, lamp.place);
    },
    light(key, now, ember = false) {
      const lamp = lamps.get(key);
      if (!lamp) return;
      lamp.shown = { ...shownOf(key, now), ember };
      world.light(lamp.site, lamp.place, lamp.shown);
      whole(now);
    },
    glow,
    warm(sim) {
      let n = 0;
      for (const { site, place, shown } of lamps.values()) {
        if (shown.glow < 0.15 || shown.ember) continue;
        const { x, y, z } = world.spot(site, place);
        sim.lifts.set([x, y + FLAME, z, shown.glow], n++ * 4);
      }
      sim.liftCount = n;
    },
  };
}
