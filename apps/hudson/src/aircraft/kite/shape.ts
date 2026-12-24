/**
 * The Kite's lines, shared by its outside and its cabin. Aircraft's axes: x right, y up, z back, metres, 0 at the centre
 * of gravity. The sim (crates/hudson/src/plane.rs) has wheels at y -1.35 (z -1.6; x 1.3 z 0.45), wing tips at x 5.4 y 0.9,
 * tail at z 5, top of the fin at y 1.6.
 */
import type { V3 } from "@vektor/shell";
import { airfoil, type Cut, curve, polygon, type Surface } from "../shape";

/** Of the fuselage: front of the cowling, firewall, end. */
export const NOSE = -2.2;
export const FIREWALL = -1.12;
export const TAIL = 5;

/** z: half width, top, bottom, squareness of the top and of the bottom half (2 round, 4 nearly a box), height of the widest line. */
const LINES = curve([
  [-2.2, 0.37, 0.24, -0.4, 2.3, 2.3, -0.08],
  [-2.1, 0.45, 0.31, -0.5, 2.4, 2.4, -0.09],
  [-1.85, 0.51, 0.37, -0.58, 2.5, 2.6, -0.1],
  [-1.4, 0.545, 0.415, -0.63, 2.6, 2.9, -0.1],
  [-1.04, 0.56, 0.45, -0.65, 2.7, 3.2, -0.08],
  [-0.72, 0.565, 0.655, -0.66, 2.7, 3.4, -0.02],
  [-0.4, 0.565, 0.82, -0.66, 3.0, 3.5, 0.02],
  [-0.1, 0.565, 0.875, -0.66, 3.4, 3.5, 0.02],
  [0.9, 0.555, 0.875, -0.645, 3.4, 3.4, 0.02],
  [1.35, 0.52, 0.835, -0.6, 3.0, 3.2, 0.03],
  [1.95, 0.43, 0.68, -0.49, 2.6, 2.8, 0.06],
  [2.6, 0.33, 0.535, -0.35, 2.3, 2.4, 0.1],
  [3.6, 0.21, 0.44, -0.13, 2.1, 2.1, 0.16],
  [4.6, 0.1, 0.4, 0.09, 2, 2, 0.24],
  [5, 0.045, 0.37, 0.18, 2, 2, 0.28],
]);
/** Nets ask for the same few z again and again. Emptied before it grows large. */
const known = new Map<number, readonly number[]>();
const STATIONS = (z: number): readonly number[] => {
  let out = known.get(z);
  if (!out) {
    if (known.size >= 4096) known.clear();
    known.set(z, (out = LINES(z)));
  }
  return out;
};

const power = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/**
 * The fuselage: `z`, and `t` 0..1 around it: 0 keel, 0.25 left side, 0.5 top, 0.75 right. Its front, cross(d/dz, d/dt), is
 * outside. Symmetrical: t and 1 - t mirror each other.
 */
export const fuselage: Surface = (z, t) => {
  const [w, top, bottom, nt, nb, mid] = STATIONS(z) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const a = t * Math.PI * 2;
  const up = -Math.cos(a);
  const n = up > 0 ? nt : nb;
  return [
    -w * power(Math.sin(a), 2 / n),
    mid + power(up, 2 / n) * (up > 0 ? top - mid : mid - bottom),
    z,
  ];
};
/** Half width of the fuselage at a height: where its right side is, for things laid on it. */
export const sideAt = (z: number, y: number): number => {
  const [w, top, bottom, nt, nb, mid] = STATIONS(z) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const h = y > mid ? (y - mid) / (top - mid) : (mid - y) / (mid - bottom);
  return w * Math.max(0, 1 - h ** (y > mid ? nt : nb)) ** (1 / (y > mid ? nt : nb));
};

// ---- glass: negative inside the opening ----

const doorGlass = polygon(
  [
    [-0.83, 0.2],
    [-0.4, 0.71],
    [0.62, 0.71],
    [0.62, 0.17],
    [-0.6, 0.15],
  ],
  0.07,
);
const rearSide = polygon(
  [
    [0.74, 0.17],
    [0.74, 0.7],
    [1.2, 0.69],
    [1.78, 0.42],
    [1.6, 0.19],
  ],
  0.09,
);
const screen = polygon(
  [
    [-1.02, 0.34],
    [-0.93, 0.3],
    [-0.47, 0.84],
    [-0.47, 1.2],
    [-1.02, 1.2],
  ],
  0.04,
);
const back = polygon(
  [
    [-0.36, 1.42],
    [0.36, 1.42],
    [0.3, 2.22],
    [-0.3, 2.22],
  ],
  0.12,
);
/** Openings in the fuselage. Take `beyond(cut, 0.02)` for the edge of the metal around a seal. */
export const WINDOWS: Readonly<Record<"screen" | "door" | "rearSide" | "rear", Cut>> = {
  screen: ([, y, z]) => screen(z, y),
  door: ([, y, z]) => doorGlass(z, y),
  rearSide: ([, y, z]) => rearSide(z, y),
  rear: ([x, y, z]) => (y < 0.45 ? 1 : back(x, z)),
};
export const noWindows: readonly Cut[] = Object.values(WINDOWS);

/** The doors' outline on both sides, negative inside: draw a gap along its zero line. */
const door = polygon(
  [
    [-0.93, 0.14],
    [-0.44, 0.76],
    [0.67, 0.76],
    [0.67, -0.5],
    [-0.78, -0.5],
  ],
  0.09,
);
export const DOOR: Cut = ([, y, z]) => door(z, y);

// ---- wings and tail ----

/** Half span, from the sim. */
export const SPAN = 5.45;
/** Straight inside of this, tapered outside. */
export const TAPER = 2.9;
/** Hinge line of flaps and ailerons, share of the chord; where flap and aileron meet; where the aileron ends. */
export const HINGE = 0.76;
export const FLAP_END = 2.85;
export const AILERON_END = 5.05;

/** Leading edge z, chord and height of the chord line at `x` >= 0. */
export const wingAt = (x: number): { front: number; chord: number; y: number } => {
  const out = Math.max(0, x - TAPER) / (SPAN - TAPER);
  return { front: -0.56 + 0.12 * out, chord: 1.52 - 0.4 * out, y: 0.86 + 0.028 * x };
};
/** The right wing without its rounded tip: x 0..SPAN, `t` around the section, 0 and 1 at the trailing edge, 0.5 at the nose; top first. */
export const wing: Surface = (x, t) => {
  const { front, chord, y } = wingAt(x);
  const [along, up] = airfoil(t, 0.12, 0.022);
  // Two degrees and a half nose up, a little less at the tip.
  const set = 0.044 - 0.02 * (x / SPAN);
  return [x, y + up * chord - (along - 0.25) * chord * set, front + along * chord] as V3;
};

/** Where the pilot's eye is at rest: the left seat. */
export const EYE: V3 = [-0.27, 0.5, 0.06];
/** The panel: its face, seen from the seat, spans these; the glare shield's top and its two ends in z. */
export const PANEL = {
  /** Bottom and top of the face, and where they stand: it leans away. */
  bottom: [-0.17, -0.63] as readonly [number, number],
  top: [0.27, -0.7] as readonly [number, number],
  half: 0.5,
  shield: { y: 0.315, front: -1.0, back: -0.56 },
};
