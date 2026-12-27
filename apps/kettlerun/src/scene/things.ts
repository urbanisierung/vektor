/** What lies and hangs about: drops, sugar, tea lights, pots, pads, gates, warm air, thorns, the stove. */
import type { Event, World } from "../core/world";
import { S } from "../core/world";
import { ball } from "../look/forms";
import { type Kit, Model } from "../look/kit";

export interface Things {
  show(event: Event): void;
  update(dt: number, time: number): void;
}

export function createThings(kit: Kit, world: World): Things {
  const { level, at } = world;
  const drop = new Model();
  ball(
    drop.round(kit.stuff.plain({ baseColor: [0.3, 0.6, 0.9], roughness: 0.1 })),
    [0, 0, 0],
    [0.2, 0.26, 0.2],
    14,
  );
  const drops = kit.mover(drop, level.drops.length);
  return {
    show() {},
    update() {
      const { state } = world;
      void S;
      level.drops.forEach(([x, y], i) => {
        if (state[at.drops + i]) kit.hide(drops + i);
        else kit.put(drops + i, x, y, 0);
      });
    },
  };
}
