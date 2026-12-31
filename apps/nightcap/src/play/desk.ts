/** What a player has in hand: one of the sleepers, one of the dreams, and the time. No page and no picture: keys, thumbs and the lesson all come through here. */
import { D, DREAMS, HZ } from "../core/tuning";
import type { NightSim } from "../core/sim";
import { F } from "../core/world";

/** Speeds one can choose. */
export const SPEEDS = { slow: 0.35, even: 1, fast: 3, faster: 8 } as const;
/** Steps wound back in a second, at first and after a while. */
const WIND = { first: 3 * HZ, most: 24 * HZ } as const;

export interface Desk {
  /** Who would get it, -1 for nobody. */
  chosen: number;
  /** Number of the dream in hand. */
  dream: number;
  /** Time stands still, and one can still give. */
  plan: boolean;
  speed: number;
  /** -1 back, 1 forth, 0: time is not being wound. */
  winding: number;
  /** Dreams of this level, in the order of the bar. */
  readonly bar: number[];
  /** Whether what is in hand can go to whom is chosen. */
  readonly ready: boolean;
  /** Time is held in the hand: wound, or moved with a finger. */
  readonly held: boolean;
  /** Fresh for a night that has just begun. */
  begin(): void;
  /** To the next one in this direction. */
  jump(dx: number, dy: number): void;
  /** Takes a dream of the bar in hand. */
  hold(dream: number): void;
  cycle(by: number): void;
  give(who?: number): boolean;
  take(): boolean;
  /** `share` 0..1 of the night so far: for the finger on the moon's track. */
  seek(share: number): void;
  /** Lets go of time: what lay ahead is forgotten. */
  release(): void;
  /** Once a frame. */
  update(dt: number): void;
}

export function createDesk(sim: NightSim): Desk {
  let wound = 0;
  let sought = false;
  const near = (): void => {
    const { world } = sim.night;
    if (world.active(desk.chosen) && desk.chosen >= 0) return;
    // The one nearest to where the last one was, or the first of all.
    const [x, y] = desk.chosen >= 0 ? [world.get(desk.chosen, F.x), world.get(desk.chosen, F.y)] : [-1, 0]; // prettier-ignore
    let [best, far] = [-1, 1e9];
    for (let i = 0; i < world.count; i++) {
      if (!world.active(i)) continue;
      const d = x < 0 ? i : Math.abs(world.get(i, F.x) - x) + Math.abs(world.get(i, F.y) - y);
      if (d < far) [best, far] = [i, d];
    }
    if (best >= 0) desk.chosen = best;
  };
  const desk: Desk = {
    chosen: -1,
    dream: 0,
    plan: false,
    speed: 1,
    winding: 0,
    bar: [],
    get ready() {
      return sim.night.world.can(desk.chosen, desk.dream);
    },
    get held() {
      return desk.winding !== 0 || sought;
    },
    begin() {
      const { level } = sim.night.world;
      desk.bar.length = 0;
      for (const d of DREAMS) if ((level.stock[d] ?? 0) > 0) desk.bar.push(D[d]);
      desk.dream = desk.bar[0] ?? 0;
      desk.chosen = -1;
      desk.plan = false;
      desk.speed = 1;
      desk.winding = 0;
      sought = false;
    },
    jump(dx, dy) {
      const { world } = sim.night;
      near();
      if (desk.chosen < 0) return;
      const [x, y] = [world.get(desk.chosen, F.x), world.get(desk.chosen, F.y)];
      let [best, far] = [-1, 1e9];
      for (let i = 0; i < world.count; i++) {
        if (i === desk.chosen || !world.active(i)) continue;
        const [ax, ay] = [world.get(i, F.x) - x, world.get(i, F.y) - y];
        let along = ax * dx + ay * dy;
        const across = Math.abs(ax * dy) + Math.abs(ay * dx);
        // Several on one spot: one after the other, by their numbers.
        if (along === 0 && across === 0 && (i - desk.chosen) * (dx + dy) > 0) along = 0.1;
        // Up and down only counts what really is higher or lower.
        if (along <= 0 || (dy !== 0 && along < 3)) continue;
        const cost = along + across * (dy !== 0 ? 1.2 : 2.5);
        if (cost < far) [best, far] = [i, cost];
      }
      if (best >= 0) desk.chosen = best;
    },
    hold(dream) {
      if (desk.bar.includes(dream)) desk.dream = dream;
    },
    cycle(by) {
      const n = desk.bar.length;
      if (n === 0) return;
      const { world } = sim.night;
      let k = desk.bar.indexOf(desk.dream);
      // Those that are used up are passed over as long as there are others.
      for (let i = 0; i < n; i++) {
        k = (k + by + n) % n;
        if (world.stock(desk.bar[k]!) > 0) break;
      }
      desk.dream = desk.bar[k]!;
    },
    give(who = desk.chosen) {
      if (desk.winding || sought) return false;
      if (who >= 0) desk.chosen = who;
      near();
      return sim.night.give(desk.chosen, desk.dream);
    },
    take() {
      return !desk.winding && !sought && sim.night.take(desk.chosen);
    },
    seek(share) {
      sought = true;
      sim.night.wind(share * sim.night.end);
    },
    release() {
      if (!desk.winding && !sought) return;
      desk.winding = 0;
      sought = false;
      wound = 0;
      sim.night.cut();
      near();
    },
    update(dt) {
      const { night } = sim;
      if (desk.winding) {
        wound += dt;
        const pace = Math.min(WIND.most, WIND.first * (1 + wound * 2));
        night.wind(night.world.tick + desk.winding * Math.max(1, Math.round(dt * pace)));
      }
      near();
    },
  };
  return desk;
}
