/**
 * A player that tries: from many moments of a night it gives one more dream to somebody and looks what becomes of it. It finds ways
 * that nobody has thought of, above all those that are too easy.
 */
import { Chance } from "./chance";
import type { Level } from "./level";
import type { Deed } from "./night";
import { D, type Dream, DREAMS } from "./tuning";
import { F, World } from "./world";

export interface Found {
  deeds: Deed[];
  home: number;
  lost: number;
  woken: number;
  score: number;
}
export interface Effort {
  /** Dreams at most. */
  dreams: number;
  /** Nights played for each further dream. */
  tries: number;
  seed?: number;
  /** Steps after which a night counts as standing still. */
  longest?: number;
  /** How many of the best nights are carried on. */
  keep?: number;
}
const COARSE = 6;

/** Plays the deeds, each at its step. `see` is called before every step. */
export function replay(
  level: Level,
  deeds: readonly Deed[],
  longest: number,
  see?: (world: World) => void,
): World {
  // prettier-ignore
  const world = new World(level);
  let at = 0;
  while (!world.over && world.tick < longest) {
    for (; at < deeds.length && deeds[at]!.tick <= world.tick; at++) {
      const { who, dream } = deeds[at]!;
      if (dream === 0) world.take(who);
      else world.give(who, dream);
    }
    see?.(world);
    world.eventCount = 0;
    world.step();
  }
  return world;
}

export function* search(level: Level, effort: Effort): Generator<Found | null> {
  const { dreams, tries, longest = 7000, keep = 12 } = effort;
  const chance = new Chance(effort.seed ?? 1);
  const kinds = DREAMS.filter((d: Dream) => (level.stock[d] ?? 0) > 0).map((d) => D[d]);
  const wide = Math.ceil(level.w / COARSE);
  const seen = new Uint8Array(wide * Math.ceil(level.h / COARSE));
  const judge = (deeds: Deed[]): Found => {
    seen.fill(0);
    let places = 0;
    const world = replay(level, deeds, longest, (w) => {
      if (w.tick % 24) return;
      for (let i = 0; i < w.count; i++) {
        if (!w.active(i)) continue;
        const k = Math.floor(w.get(i, F.y) / COARSE) * wide + Math.floor(w.get(i, F.x) / COARSE);
        if (seen[k]) continue;
        seen[k] = 1;
        places++;
      }
    });
    const { home, lost, woken } = world;
    return { deeds, home, lost, woken, score: home * 100 - lost * 10 + places * 4 };
  };
  let best: Found[] = [judge([])];
  for (let n = 1; n <= dreams; n++) {
    const next: Found[] = [];
    for (let t = 0; t < tries; t++) {
      const from = best[Math.floor(chance.next() ** 2 * best.length)]!;
      const last = from.deeds.at(-1)?.tick ?? 0;
      const tick = last + Math.floor(chance.next() ** 1.6 * 2600) + 1;
      // Dreams are given to somebody who is on the way at that moment: ask the night itself.
      const world = replay(level, from.deeds, tick);
      const who = Array.from({ length: world.count }, (_, i) => i).filter((i) => world.active(i));
      if (who.length === 0) continue;
      const deed = { tick: world.tick, who: chance.next() < 0.4 ? who[0]! : chance.one(who), dream: chance.one(kinds) }; // prettier-ignore
      if (!world.can(deed.who, deed.dream)) continue;
      const found = judge([...from.deeds, deed]);
      next.push(found);
      yield found;
    }
    next.sort((a, b) => b.score - a.score);
    // Not twenty times the same night.
    const kept: Found[] = [];
    for (const f of next) {
      if (kept.length >= keep) break;
      if (kept.filter((k) => k.score === f.score).length < 2) kept.push(f);
    }
    best = [...kept, ...best.slice(0, 2)];
    yield null;
  }
}
