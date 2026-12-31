/**
 * A way through a level in words: `mason 0 r40` gives the mason to sleeper 0 as soon as it walks to the right and has reached column 40.
 * Conditions: `r40`, `l40` walks right or left past a column; `t600` from this step on; `y>30`, `y<30`; `fall` in the air; `any` for a
 * sleeper: whoever comes first. `take 3 t900` calls a dream back. One after the other.
 */
import { D, type Dream, S } from "./tuning";
import { F, type World } from "./world";

export interface Order {
  /** 0: take. */
  dream: number;
  /** -1: anybody. */
  who: number;
  ways: ((world: World, who: number) => boolean)[];
  text: string;
}
export function read(text: string): Order {
  const [what = "", whom = "", ...rest] = text.split(" ");
  const dream = what === "take" ? 0 : D[what as Dream];
  const who = whom === "any" ? -1 : Number(whom);
  if (dream === undefined || !Number.isInteger(who)) throw new Error(`No such order: ${text}`);
  const ways = rest.map((c): Order["ways"][number] => {
    const n = Number(c.replace(/^\D+/, ""));
    if (c === "fall") return (w, i) => w.get(i, F.state) === S.fall || w.get(i, F.state) === S.float; // prettier-ignore
    if (!Number.isFinite(n)) throw new Error(`No such condition: ${c}`);
    if (c.startsWith("y>")) return (w, i) => w.get(i, F.y) > n;
    if (c.startsWith("y<")) return (w, i) => w.get(i, F.y) < n;
    if (c.startsWith("t")) return (w) => w.tick >= n;
    if (c.startsWith("r")) return (w, i) => w.get(i, F.dir) > 0 && w.get(i, F.x) >= n;
    if (c.startsWith("l")) return (w, i) => w.get(i, F.dir) < 0 && w.get(i, F.x) <= n;
    throw new Error(`No such condition: ${c}`);
  });
  return { dream, who, ways, text };
}
const ready = (order: Order, world: World, who: number): boolean =>
  world.active(who) &&
  (order.dream === 0 ? world.get(who, F.dream) !== 0 : world.can(who, order.dream)) &&
  order.ways.every((way) => way(world, who));

/** A player that follows a plan. */
export class Guide {
  private at = 0;
  private readonly orders: Order[];
  constructor(plan: readonly string[]) {
    this.orders = plan.map(read);
  }
  get done(): boolean {
    return this.at >= this.orders.length;
  }
  get next(): string {
    return this.orders[this.at]?.text ?? "";
  }
  /** Who is to get what now, or null. Before every step. */
  think(world: World): { who: number; dream: number } | null {
    const order = this.orders[this.at];
    if (!order) return null;
    const { who, dream } = order;
    for (let i = who < 0 ? 0 : who; i < (who < 0 ? world.count : who + 1); i++)
      if (ready(order, world, i)) {
        this.at++;
        return { who: i, dream };
      }
    return null;
  }
}
/** Longest that a level may take to play itself: ten minutes. */
export const LONGEST = 36_000;
/** Plays a plan to the end. */
export function follow(world: World, plan: readonly string[], longest = LONGEST): Guide {
  const guide = new Guide(plan);
  while (!world.over && world.tick < longest) {
    for (let deed; (deed = guide.think(world));)
      if (deed.dream === 0) world.take(deed.who);
      else world.give(deed.who, deed.dream);
    world.eventCount = 0;
    world.step();
  }
  return guide;
}
