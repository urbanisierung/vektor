/** Street lamps: tall grey posts, an arm in a double bend, a flat LED head of warm white (4000 K). */
import { Mesher } from "@vektor/shell";
import type { LampLook } from "../../../street/lamps";

const HIGH = 9.4;
const REACH = 2.7;

export const LAMPS: LampLook = {
  every: 30,
  light: [REACH, HIGH - 0.15],
  colour: [118, 90, 62],
  post() {
    const m = new Mesher();
    m.pipe(
      [
        [0, 0, 0],
        [0, HIGH - 1.5, 0],
        [0.18, HIGH - 0.75, 0],
        [0.65, HIGH - 0.3, 0],
        [1.35, HIGH - 0.08, 0],
        [REACH - 0.35, HIGH + 0.02, 0],
      ],
      0.07,
      8,
    );
    m.lathe(
      [
        [0, 0.16],
        [1.1, 0.13],
        [1.2, 0.07],
      ],
      8,
      [0, 0, 0],
      "y",
    );
    m.box([REACH, HIGH + 0.02, 0], [0.42, 0.055, 0.19], 0.04);
    return m;
  },
  metal: { baseColor: [0.22, 0.23, 0.24], roughness: 0.45, metallic: 0.5 },
  glass() {
    const m = new Mesher();
    m.box([REACH + 0.04, HIGH - 0.045, 0], [0.33, 0.012, 0.14]);
    return m;
  },
  glow: { baseColor: [0.4, 0.4, 0.4], emissive: [26, 20, 13.5], atNight: true },
};
