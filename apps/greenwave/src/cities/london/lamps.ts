/** Lamps of cast iron, as they stand in Whitehall and along the river: a fluted column, two scrolls, two lanterns. */
import { Mesher, type V3 } from "@vektor/shell";
import type { LampLook } from "../../street/lamps";

const HIGH = 6.7;
const REACH = 0.95;
const SIDES = [-1, 1] as const;

function post(): Mesher {
  const m = new Mesher();
  m.lathe(
    [
      [0, 0.34],
      [0.12, 0.34],
      [0.16, 0.27],
      [0.85, 0.24],
      [0.95, 0.29],
      [1.05, 0.17],
      [1.3, 0.12],
      [1.36, 0.16],
      [1.44, 0.11],
      [4.2, 0.085],
      [4.26, 0.13],
      [4.36, 0.08],
      [HIGH - 0.35, 0.065],
      [HIGH - 0.28, 0.12],
      [HIGH - 0.1, 0.06],
      [HIGH + 0.75, 0.045],
      [HIGH + 0.85, 0.11],
      [HIGH + 1.0, 0.09],
      [HIGH + 1.25, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  for (const side of SIDES) {
    const scroll = Array.from({ length: 11 }, (_, i): V3 => {
      const a = (i / 10) * Math.PI;
      return [side * (REACH * 0.5 - Math.cos(a) * REACH * 0.5), HIGH - 0.2 + Math.sin(a) * 0.62, 0];
    });
    m.pipe(scroll, 0.035, 6);
    m.pipe(
      [
        [0, HIGH - 0.95, 0],
        [side * REACH * 0.55, HIGH - 0.35, 0],
        [side * REACH * 0.62, HIGH + 0.1, 0],
      ],
      0.022,
      5,
    );
    // The lantern's crown and foot; six ribs between them.
    m.lathe(
      [
        [HIGH - 0.17, 0.26],
        [HIGH - 0.12, 0.27],
        [HIGH + 0.06, 0.1],
        [HIGH + 0.14, 0.12],
        [HIGH + 0.24, 0],
      ],
      6,
      [side * REACH, 0, 0],
      "y",
    );
    m.lathe(
      [
        [HIGH - 0.96, 0],
        [HIGH - 0.88, 0.09],
        [HIGH - 0.82, 0.12],
      ],
      6,
      [side * REACH, 0, 0],
      "y",
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      m.pipe(
        [
          [side * REACH + Math.cos(a) * 0.12, HIGH - 0.84, Math.sin(a) * 0.12],
          [side * REACH + Math.cos(a) * 0.255, HIGH - 0.17, Math.sin(a) * 0.255],
        ],
        0.012,
        3,
      );
    }
  }
  return m;
}
function glass(): Mesher {
  const m = new Mesher();
  for (const side of SIDES)
    m.lathe(
      [
        [HIGH - 0.83, 0.11],
        [HIGH - 0.17, 0.245],
      ],
      6,
      [side * REACH, 0, 0],
      "y",
    );
  return m;
}

export const LAMPS: LampLook = {
  every: 30,
  light: [REACH + 0.35, HIGH - 0.4],
  colour: [88, 62, 36],
  post,
  metal: { baseColor: [0.014, 0.016, 0.015], roughness: 0.42, metallic: 0.4 },
  glass,
  glow: { baseColor: [0.4, 0.35, 0.3], emissive: [17, 11.5, 6], atNight: true },
};
