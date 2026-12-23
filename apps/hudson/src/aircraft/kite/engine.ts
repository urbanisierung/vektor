/** Propeller: spinner and three twisted blades on the shaft, and above a few turns a second the pane that stands for them. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { airfoil, curve, Skin, steps, type Surface } from "../shape";
import { eased, type Kit, lerp, loft, outward, revolve } from "./kit";

export const HUB: V3 = [0, -0.05, -2.29];
export const PROP_RADIUS = 0.95;
export const BLADES = 3;

/** r: chord, angle out of the plane of turning (radians), thickness share. */
const BLADE = curve([
  [0.11, 0.07, 0.95, 0.5],
  [0.2, 0.09, 0.88, 0.2],
  [0.4, 0.15, 0.62, 0.11],
  [0.65, 0.14, 0.43, 0.085],
  [0.85, 0.11, 0.33, 0.07],
  [0.92, 0.085, 0.3, 0.07],
  [0.95, 0.03, 0.29, 0.07],
]);

/** The blade that points up. It turns towards +x, pulling towards -z. */
const blade: Surface = (r, t) => {
  const [chord, pitch, share] = BLADE(r) as [number, number, number];
  const [along, up] = airfoil(t, share, 0.02);
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  // Chord from the leading edge, which is ahead in the turning; the back of the section faces forward.
  const a = (0.42 - along) * chord;
  const u = up * chord;
  return [HUB[0] + c * a + s * u, HUB[1] + r * (PROP_RADIUS / 0.95), HUB[2] - s * a + c * u - 0.0];
};

export interface Propeller {
  /** Turns with the engine. */
  shaft: Joint;
  /** The real blades: hidden once they are a blur. */
  blades: Joint;
}

export function buildPropeller(kit: Kit): Propeller {
  const shaft = kit.joint(HUB, [0, 0, 1]);
  const blades = kit.joint(HUB, [0, 0, 1], shaft);

  // Spinner with its back plate and screws.
  revolve(
    kit.skin("spinner", shaft),
    [
      [-0.085, 0.172],
      [-0.025, 0.163],
      [0.045, 0.133],
      [0.105, 0.09],
      [0.145, 0.047],
      [0.164, 0.018],
      [0.17, 0],
    ],
    HUB,
    [0, 0, -1],
    40,
  );
  revolve(
    kit.skin("alloy", shaft),
    [
      [-0.105, 0.158],
      [-0.105, 0.179],
      [-0.083, 0.177],
      [-0.083, 0.17],
    ],
    HUB,
    [0, 0, -1],
    40,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    revolve(
      kit.skin("steel", shaft),
      [
        [0, 0.008],
        [0.005, 0.006],
        [0.006, 0],
      ],
      [HUB[0] + Math.sin(a) * 0.169, HUB[1] + Math.cos(a) * 0.169, HUB[2] + 0.055],
      [Math.sin(a), Math.cos(a), 0],
      6,
    );
  }

  const one = new Skin();
  const tip = new Skin();
  const middle: V3 = [HUB[0], HUB[1] + 0.5, HUB[2]];
  const ts = eased(0, 0.5, 10);
  for (const half of [ts, ts.map((t) => t + 0.5)]) {
    outward(one, blade, steps(0.11, 0.865, 18), half, middle);
    outward(tip, blade, [...steps(0.865, 0.92, 2), ...steps(0.92, 0.95, 3).slice(1)], half, [
      HUB[0],
      HUB[1] + 0.9,
      HUB[2],
    ]);
  }
  // Cuffs at the roots.
  const cuff = new Skin();
  loft(
    cuff,
    (s) => ({
      at: [HUB[0], HUB[1] + 0.1 + 0.09 * s, HUB[2]],
      u: [1, 0, 0],
      v: [0, 0, 1],
      a: 0.038 - 0.006 * s,
      b: 0.034 - 0.012 * s,
    }),
    steps(0, 1, 3),
    16,
  );
  for (let k = 0; k < BLADES; k++) {
    // Clockwise seen from behind.
    const a = (k / BLADES) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const turn = ([x, y, z]: V3): V3 => [c * x + s * y, -s * x + c * y, z];
    const move = (p: V3): V3 => {
      const [x, y] = turn([p[0] - HUB[0], p[1] - HUB[1], 0]);
      return [x + HUB[0], y + HUB[1], p[2]];
    };
    kit.skin("blade", blades).append(one, move, turn);
    kit.skin("bladeTip", blades).append(tip, move, turn);
    kit.skin("alloy", shaft).append(cuff, move, turn);
  }
  // Crankshaft flange behind the spinner.
  const flange = new Mesher();
  flange.pipe(
    [
      [0, HUB[1], -2.2],
      [0, HUB[1], -2.24],
    ],
    0.09,
    16,
  );
  kit.skin("steel", shaft).add(flange, 40);
  return { shaft, blades };
}

/** The disc for the pane: u from the hub to the tips, v once around the way they turn. It faces forward. */
export function propellerDisc(): Skin {
  return new Skin().patch(
    (r, a) => [
      HUB[0] + Math.sin(a * Math.PI * 2) * r * PROP_RADIUS,
      HUB[1] + Math.cos(a * Math.PI * 2) * r * PROP_RADIUS,
      HUB[2],
    ],
    steps(0.14, 1, 6),
    steps(0, 1, 64),
    { uv: (r, a) => [lerp(0, 1, r), a] },
  );
}
