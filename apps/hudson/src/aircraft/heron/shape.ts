/**
 * The Heron's lines, shared by its outside and its cabin. Aircraft's axes: x right, y up, z back, metres, 0 at the centre
 * of gravity. The sim (crates/hudson) has wing tips at x 5.4 y 0.9, tail at z 5, top of the fin at y 1.6, floats at
 * x 1.25 with the keel of `floats.rs`; it swims with the water at about y -1.35.
 */
import type { V3 } from "@vektor/shell";
import { airfoil, type Cut, curve, polygon, type Surface } from "../shape";

/** Of the fuselage: front of its sheet metal (the engine is before it), firewall joint, end. */
export const NOSE = -1.72;
export const FIREWALL = -1.45;
export const TAIL = 5;

/** z: half width, top, bottom, squareness of the top and of the bottom half (2 round), height of the widest line. */
const STATIONS = curve([
  [-1.72, 0.47, 0.43, -0.53, 2.1, 2.2, -0.05],
  [-1.45, 0.57, 0.46, -0.65, 2.6, 3.0, -0.08],
  [-1.1, 0.62, 0.48, -0.74, 3.2, 4.2, -0.1],
  [-0.8, 0.64, 0.62, -0.78, 3.3, 4.8, -0.06],
  [-0.45, 0.65, 0.86, -0.8, 4.2, 5.0, 0.04],
  [0.4, 0.65, 0.87, -0.8, 4.4, 5.0, 0.04],
  [1.2, 0.635, 0.865, -0.77, 4.2, 4.8, 0.04],
  [1.75, 0.57, 0.8, -0.66, 3.5, 4.2, 0.06],
  [2.4, 0.45, 0.68, -0.48, 3.0, 3.5, 0.1],
  [3.3, 0.29, 0.52, -0.25, 2.6, 2.8, 0.14],
  [4.4, 0.13, 0.42, 0.0, 2.2, 2.2, 0.21],
  [5, 0.045, 0.36, 0.15, 2, 2, 0.26],
]);

const power = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;
type Station = [number, number, number, number, number, number];

/**
 * The fuselage: `z`, and `t` 0..1 around it: 0 keel, 0.25 left side, 0.5 top, 0.75 right. Its front, cross(d/dz, d/dt), is
 * outside. Symmetrical: t and 1 - t mirror each other.
 */
export const fuselage: Surface = (z, t) => {
  const [w, top, bottom, nt, nb, mid] = STATIONS(z) as Station;
  const a = t * Math.PI * 2;
  const up = -Math.cos(a);
  const n = up > 0 ? nt : nb;
  return [
    -w * power(Math.sin(a), 2 / n),
    mid + power(up, 2 / n) * (up > 0 ? top - mid : mid - bottom),
    z,
  ];
};
/** Half width of the fuselage at a height. */
export const sideAt = (z: number, y: number): number => {
  const [w, top, bottom, nt, nb, mid] = STATIONS(z) as Station;
  const h = y > mid ? (y - mid) / (top - mid) : (mid - y) / (mid - bottom);
  const n = y > mid ? nt : nb;
  return w * Math.max(0, 1 - h ** n) ** (1 / n);
};

// ---- glass: negative inside the opening ----

const screen = polygon(
  [
    [-1.12, 0.41],
    [-0.98, 0.38],
    [-0.5, 0.78],
    [-0.5, 1.2],
    [-1.12, 1.2],
  ],
  0.04,
);
const doorGlass = polygon(
  [
    [-0.77, 0.22],
    [-0.42, 0.73],
    [0.18, 0.73],
    [0.18, 0.18],
    [-0.55, 0.18],
  ],
  0.07,
);
const midSide = polygon(
  [
    [0.36, 0.19],
    [0.36, 0.72],
    [1.08, 0.72],
    [1.08, 0.19],
  ],
  0.1,
);
const rearSide = polygon(
  [
    [1.26, 0.22],
    [1.26, 0.7],
    [1.52, 0.68],
    [1.86, 0.42],
    [1.78, 0.22],
  ],
  0.09,
);
/** Openings in the fuselage. The windscreen is two panes with a post between them. */
export const WINDOWS: Readonly<Record<"screen" | "door" | "midSide" | "rearSide", Cut>> = {
  screen: ([x, y, z]) => Math.max(screen(z, y), 0.018 - Math.abs(x)),
  door: ([, y, z]) => doorGlass(z, y),
  midSide: ([, y, z]) => midSide(z, y),
  rearSide: ([, y, z]) => rearSide(z, y),
};
export const noWindows: readonly Cut[] = Object.values(WINDOWS);

/** The pilots' doors on both sides, negative inside: draw a gap along its zero line. */
const door = polygon(
  [
    [-0.87, 0.14],
    [-0.47, 0.8],
    [0.26, 0.8],
    [0.26, -0.64],
    [-0.72, -0.64],
  ],
  0.09,
);
export const DOOR: Cut = ([, y, z]) => door(z, y);
/** The cargo door, on the left side only. */
const cargo = polygon(
  [
    [0.3, -0.64],
    [0.3, 0.79],
    [1.15, 0.79],
    [1.15, -0.64],
  ],
  0.09,
);
export const CARGO: Cut = ([x, y, z]) => (x > 0 ? 1 : cargo(z, y));

// ---- wings ----

/** Half span, from the sim. */
export const SPAN = 5.45;
/** Hinge line of flaps and ailerons, share of the chord; where flap and aileron meet; where the aileron ends. */
export const HINGE = 0.75;
export const FLAP_END = 2.95;
export const AILERON_END = 5.08;

/** Leading edge z, chord and height of the chord line at `x`: a square wing of one chord. */
export const wingAt = (x: number): { front: number; chord: number; y: number } => ({
  front: -0.56,
  chord: 1.62,
  y: 0.825 + 0.015 * Math.abs(x),
});
/** The right wing without its tip: x 0..SPAN, `t` around the section, 0 and 1 at the trailing edge, 0.5 at the nose. */
export const wing: Surface = (x, t) => {
  const { front, chord, y } = wingAt(x);
  const [along, up] = airfoil(t, 0.13, 0.03);
  const set = 0.038 - 0.016 * (x / SPAN);
  return [x, y + up * chord - (along - 0.25) * chord * set, front + along * chord] as V3;
};

// ---- the cockpit ----

/** Where the pilot's eye is at rest: the left seat. */
export const EYE: V3 = [-0.3, 0.62, -0.1];
/** The panel: its face, seen from the seat, spans these; the glare shield's top and its two ends in z. */
export const PANEL = {
  /** Bottom and top of the face, and where they stand: it leans away. */
  bottom: [-0.045, -0.74] as readonly [number, number],
  top: [0.395, -0.81] as readonly [number, number],
  half: 0.5,
  shield: { y: 0.44, front: -1.08, back: -0.66 },
};
/** Of the cabin floor. */
export const FLOOR = -0.64;
