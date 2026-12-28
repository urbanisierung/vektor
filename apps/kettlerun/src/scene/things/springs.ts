/** What throws the kettle up, if a level has nothing of its own: a stretched skin that gives way and springs back. */
import { S } from "../../core/world";
import { Model } from "../../look/kit";
import type { Make } from "./types";

export const springs: Make = (kit, world) => {
  const all = world.level.springs ?? [];
  const slots = all.map(({ w }) => {
    const model = new Model();
    model.flat(kit.stuff.of("clay", 0xb0573c)).box([w / 2, -0.5, 0], [w / 2, 0.5, 0.8], 0.12);
    return kit.mover(model);
  });
  const since = new Float32Array(all.length).fill(9);
  return {
    show({ kind, n }) {
      if (kind === "spring") since[n] = 0;
    },
    update(dt) {
      all.forEach(({ x, y }, i) => {
        const t = (since[i]! += dt);
        const near = Math.abs(world.state[S.x]! - x) < 30;
        if (near) kit.put(slots[i]!, x, y - 0.35 * Math.exp(-6 * t) * Math.cos(t * 26), 0);
        else kit.hide(slots[i]!);
      });
    },
  };
};
