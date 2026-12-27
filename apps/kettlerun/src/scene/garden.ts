import type { Theme } from "./types";
import { plain, plainCarrier } from "./plain";

export const garden: Theme = {
  carrier: plainCarrier,
  build(kit, level) {
    plain(kit, level);
    const { environment } = kit.engine;
    environment.sun.direction = [0.4, 0.7, 0.59];
    environment.sun.color = [3, 2.8, 2.5];
    environment.sky = 3.2;
    environment.exposure = 1;
    return { update() {} };
  },
};
