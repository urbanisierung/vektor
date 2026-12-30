/** A player that is a program: walks, waits until it can go on, and presses. It proves that the game can be finished. */
import { KNOT, WICK } from "./level";
import type { World } from "./world";

/** To a place on an island, on to the next island, pick up, drop or throw or cut or light, or wait some steps. */
export type Order =
  | { go: number }
  | { hop: 1 | -1 }
  | { lift: number }
  | { act: "throw" | "drop" | "cut" | "light"; face?: 1 | -1 }
  | { wait: number };

/** The way that the level is made for. */
export const ROUTE: readonly Order[] = [
  { wait: 30 },
  { lift: 0 },
  { go: -2.6 },
  { act: "throw", face: -1 },
  { hop: 1 },
  { lift: 1 },
  { go: 2.6 },
  { act: "throw", face: 1 },
  { hop: 1 },
  { hop: 1 },
  { go: KNOT },
  { act: "cut" },
  { hop: 1 },
  { go: WICK },
  { act: "light" },
];

/** Writes `world.input` before each step. True as long as there is something to do. */
export function follow(world: World, route: readonly Order[]): () => boolean {
  let at = 0;
  let since = 0;
  let from = world.on;
  const next = (): void => {
    at++;
    since = 0;
    from = world.on;
  };
  return () => {
    const { input } = world;
    input.x = 0;
    input.act = false;
    const order = route[at];
    if (!order) return false;
    since++;
    const walk = (u: number): boolean => {
      const d = u - world.u;
      if (Math.abs(d) < 0.08) return true;
      input.x = Math.sign(d) * Math.min(1, Math.max(0.2, Math.abs(d) * 4));
      return false;
    };
    if ("wait" in order) {
      if (since > order.wait) next();
    } else if ("go" in order) {
      if (walk(order.go)) next();
    } else if ("hop" in order) {
      if (world.on !== from && !world.hopping) next();
      else if (!world.hopping) input.x = order.hop;
    } else if ("lift" in order) {
      const { on, u } = world.where(order.lift);
      if (world.held === order.lift) next();
      else if (on === world.on && walk(u - 0.6) && world.act === "lift") input.act = since % 8 < 2;
    } else if (order.face && world.face !== order.face) input.x = order.face * 0.2;
    else if (world.act === order.act) {
      input.act = true;
      next();
    }
    return true;
  };
}
