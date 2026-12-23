import { beam } from "./shapes";
import type { Machine } from "./rig";

export const escapement: Machine = {
  build(k) {
    k.bone("hips", null, [0, 1, 0]);
    k.part("hips", "ash", (m) => beam(m, [0, -1, 0], [0, 1, 0], 0.5));
  },
  pose() {},
};
