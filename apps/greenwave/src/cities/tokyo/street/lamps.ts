/** Street lamps: slim grey posts with a flat white head. */
import { Mesher } from "@vektor/shell";
import type { LampLook } from "../../../street/lamps";

const HIGH = 8.2;
const REACH = 2.3;

export const LAMPS: LampLook = {
  every: 32,
  light: [REACH, HIGH - 0.1],
  colour: [112, 106, 92],
  post() {
    const m = new Mesher();
    m.pipe(
      [
        [0, 0, 0],
        [0, HIGH - 0.5, 0],
        [0.35, HIGH - 0.1, 0],
        [REACH - 0.4, HIGH + 0.1, 0],
      ],
      0.07,
      8,
    );
    m.box([0, 0.7, 0], [0.11, 0.7, 0.11], 0.03);
    m.box([REACH, HIGH + 0.1, 0], [0.45, 0.045, 0.15], 0.03);
    return m;
  },
  metal: { baseColor: [0.3, 0.29, 0.27], roughness: 0.45, metallic: 0.5 },
  glass() {
    const m = new Mesher();
    m.box([REACH, HIGH + 0.045, 0], [0.38, 0.014, 0.11]);
    return m;
  },
  glow: { baseColor: [0.4, 0.4, 0.4], emissive: [22, 21, 18], atNight: true },
};
