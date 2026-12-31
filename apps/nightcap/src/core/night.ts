/** A night that is written down as it goes, so that it can be wound back to any moment, and forward again as long as nothing else is done. */
import type { Level } from "./level";
import { type Kept, World } from "./world";

export interface Deed {
  tick: number;
  who: number;
  /** 0: the dream was called back. */
  dream: number;
}
/** Steps between two moments that are kept whole. */
const EVERY = 120;

export class Night {
  readonly world: World;
  readonly deeds: Deed[] = [];
  private readonly kept: Kept[] = [];
  /** The last step that has been lived through. */
  end = 0;
  private at = 0;

  constructor(level: Level) {
    this.world = new World(level);
    this.kept.push(this.world.keep());
  }
  give(who: number, dream: number): boolean {
    if (!this.world.give(who, dream)) return false;
    this.write(who, dream);
    return true;
  }
  take(who: number): boolean {
    if (!this.world.take(who)) return false;
    this.write(who, 0);
    return true;
  }
  private write(who: number, dream: number): void {
    const { tick } = this.world;
    // From here on it is another night.
    this.deeds.length = this.at;
    this.deeds.push({ tick, who, dream });
    this.at = this.deeds.length;
    this.end = tick;
    this.kept.length = Math.min(this.kept.length, Math.floor(tick / EVERY) + 1);
  }
  step(): void {
    const { world } = this;
    while (this.at < this.deeds.length && this.deeds[this.at]!.tick <= world.tick) {
      const { who, dream } = this.deeds[this.at++]!;
      if (dream === 0) world.take(who);
      else world.give(who, dream);
    }
    world.step();
    const { tick } = world;
    if (tick % EVERY === 0 && this.kept.length === tick / EVERY) this.kept.push(world.keep());
    if (tick > this.end) this.end = tick;
  }
  /** What was done after this moment is forgotten. */
  cut(): void {
    const { tick } = this.world;
    this.deeds.length = this.at;
    this.end = tick;
    this.kept.length = Math.min(this.kept.length, Math.floor(tick / EVERY) + 1);
  }
  /** To any moment between the beginning and `end`. */
  wind(to: number): void {
    const { world } = this;
    const goal = Math.max(0, Math.min(this.end, Math.round(to)));
    if (goal === world.tick) return;
    if (goal < world.tick || goal - world.tick > EVERY) {
      const i = Math.min(this.kept.length - 1, Math.floor(goal / EVERY));
      world.restore(this.kept[i]!);
      this.at = this.deeds.findIndex((d) => d.tick >= world.tick);
      if (this.at < 0) this.at = this.deeds.length;
    }
    while (world.tick < goal) {
      world.eventCount = 0;
      this.step();
    }
    world.eventCount = 0;
  }
}
