/** Woodlice, bristles, wasps, spiders, jackdaws. */
import type { Event, World } from "../core/world";
import { FOE, F, GONE } from "../core/world";
import { ball } from "../look/forms";
import { type Kit, Model } from "../look/kit";

export interface Foes {
  show(event: Event): void;
  update(dt: number, time: number): void;
}

export function createFoes(kit: Kit, world: World): Foes {
  const { level, at } = world;
  const one = new Model();
  ball(
    one.round(kit.stuff.plain({ baseColor: [0.4, 0.1, 0.1] })),
    [0, 0.4, 0],
    [0.6, 0.4, 0.5],
    14,
  );
  const slots = kit.mover(one, level.foes.length);
  return {
    show() {},
    update() {
      const { state: s } = world;
      level.foes.forEach((_, i) => {
        const o = at.foes + i * FOE;
        if (s[o + F.mood] === GONE) kit.hide(slots + i);
        else kit.put(slots + i, s[o + F.x]!, s[o + F.y]!, 0);
      });
    },
  };
}
