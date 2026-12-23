/** The radial engine of seven cylinders in its short ring, the exhaust, and the three-blade propeller. */
import { add, Mesher, scale, unit, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { airfoil, curve, Skin, steps, type Surface } from "../shape";
import { eased, lerp, loft, outward, revolve, rod } from "../kite/kit";
import { type Kit, ringSurface } from "./kit";
import { fuselage, NOSE } from "./shape";

export const CENTRE = -0.05;
/** The cylinders' plane. */
const PLANE = -2.04;
export const HUB: V3 = [0, CENTRE, -2.46];
export const PROP_RADIUS = 1.12;
const BLADES = 3;
const CYLINDERS = 7;

/** Around the engine's axis: angle from the top towards +x, radius, z. */
const round = (a: number, r: number, z: number): V3 => [
  Math.sin(a) * r,
  CENTRE + Math.cos(a) * r,
  z,
];

/** Cooling fins: thin plates from `from` to `to`, `count` of them, between the radii. */
const fins = (
  from: number,
  to: number,
  count: number,
  core: number,
  out: (u: number) => number,
): [number, number][] => {
  const profile: [number, number][] = [[from, core]];
  const pitch = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const at = from + i * pitch;
    const r = out(i / (count - 1));
    profile.push([at + pitch * 0.25, core], [at + pitch * 0.4, r], [at + pitch * 0.72, r]);
    profile.push([at + pitch * 0.85, core]);
  }
  profile.push([to, core]);
  return profile;
};

function cylinder(kit: Kit, a: number): void {
  const axis: V3 = [Math.sin(a), Math.cos(a), 0];
  const base: V3 = [0, CENTRE, PLANE];
  const side: V3 = [Math.cos(a), -Math.sin(a), 0];
  const at = (r: number, across = 0, z = 0): V3 => add(round(a, r, PLANE + z), scale(side, across));
  revolve(
    kit.skin("cylinder"),
    fins(0.2, 0.39, 7, 0.066, () => 0.098),
    base,
    axis,
    10,
  );
  revolve(
    kit.skin("head"),
    [...fins(0.39, 0.52, 4, 0.075, (u) => 0.114 - 0.03 * u * u), [0.535, 0.05], [0.54, 0]],
    base,
    axis,
    10,
  );
  // Hold-down flange with its nuts.
  revolve(
    kit.skin("steel"),
    [
      [0.17, 0.09],
      [0.205, 0.09],
      [0.21, 0.07],
    ],
    base,
    axis,
    14,
  );
  const boxes = new Mesher();
  const rods = new Mesher();
  for (const s of [-1, 1]) {
    // Rocker box at the head's front, pushrod to it.
    loft(
      kit.skin("enamel"),
      (u) => ({
        at: at(0.515, s * 0.043, -0.035 - 0.07 * u),
        u: side,
        v: axis,
        a: 0.03 * Math.sqrt(1 - 0.75 * u * u * u),
        b: 0.036 * Math.sqrt(1 - 0.75 * u * u * u),
        square: 3,
      }),
      [0, 0.5, 0.85, 1],
      8,
    );
    revolve(
      kit.skin("chrome"),
      [
        [0, 0.01],
        [0.008, 0.008],
        [0.01, 0],
      ],
      at(0.515, s * 0.043, -0.105),
      [0, 0, -1],
      6,
    );
    rods.pipe([at(0.17, s * 0.035, -0.125), at(0.49, s * 0.052, -0.095)], 0.0105, 7);
  }
  kit.skin("alloy").add(rods, 40);
  // Spark plug and its lead, back to the case.
  rods.box(at(0.47, 0.085, -0.05), [0.012, 0.012, 0.012], 0.004);
  const lead = new Mesher();
  lead.pipe(
    [at(0.17, 0.085, -0.11), at(0.3, 0.13, -0.1), at(0.44, 0.12, -0.075), at(0.475, 0.095, -0.055)],
    0.006,
    5,
  );
  kit.skin("dark").add(lead, 50);
  // Intake from the case's back, exhaust stub to the collector ring.
  boxes.pipe(
    [
      at(0.18, -0.02, 0.13),
      at(0.34, -0.085, 0.14),
      at(0.45, -0.075, 0.075),
      at(0.46, -0.045, 0.03),
    ],
    0.027,
    8,
  );
  kit.skin("case").add(boxes, 50);
  const stub = new Mesher();
  stub.pipe(
    [at(0.45, 0.04, 0.04), at(0.47, 0.085, 0.11), round(a + 0.2, 0.43, PLANE + 0.19)],
    0.028,
    8,
  );
  kit.skin("heat").add(stub, 50);
}

export function buildEngine(kit: Kit): void {
  for (let k = 0; k < CYLINDERS; k++) cylinder(kit, (k / CYLINDERS) * Math.PI * 2);
  // Crankcase, its nose and the accessory drum behind.
  const axis: V3 = [0, 0, -1];
  revolve(
    kit.skin("case"),
    [
      [1.72, 0.27],
      [1.86, 0.24],
      [1.9, 0.19],
      [1.93, 0.195],
      [2.12, 0.195],
      [2.15, 0.17],
      [2.2, 0.15],
      [2.3, 0.1],
      [2.35, 0.075],
      [2.36, 0],
    ],
    [0, CENTRE, 0],
    axis,
    28,
  );
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.11;
    revolve(
      kit.skin("chrome"),
      [
        [0, 0.011],
        [0.012, 0.01],
        [0.014, 0],
      ],
      round(a, 0.165, -2.15),
      axis,
      6,
    );
  }
  // Collector ring, the pipe out under the right side, with its dark mouth.
  const ring = new Mesher();
  ring.pipe(
    steps(0, Math.PI * 2, 36).map((a) => round(a, 0.43, PLANE + 0.2)),
    0.042,
    10,
  );
  const mouth: V3 = [0.3, -0.83, -1.33];
  ring.pipe(
    [round(2.5, 0.43, PLANE + 0.2), [0.28, -0.56, -1.7], [0.29, -0.76, -1.5], mouth],
    0.056,
    14,
  );
  kit.skin("heat").add(ring, 50);
  revolve(
    kit.skin("soot"),
    [
      [-0.01, 0.047],
      [0.002, 0.047],
      [0.002, 0],
    ],
    mouth,
    unit([0.04, -0.35, 0.93]),
    14,
  );
  // Mount: a ring and tubes to the firewall.
  const mount = new Mesher();
  mount.pipe(
    steps(0, Math.PI * 2, 32).map((a) => round(a, 0.3, -1.84)),
    0.018,
    6,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    mount.pipe([round(a, 0.3, -1.84), round(a + 0.25, 0.4, NOSE + 0.01)], 0.018, 6);
    mount.pipe([round(a, 0.3, -1.84), round(a - 0.25, 0.4, NOSE + 0.01)], 0.018, 6);
  }
  kit.skin("steel").add(mount, 45);
  // Carburettor's air scoop under the engine.
  loft(
    kit.skin("trim"),
    (s) => ({
      at: [0, -0.585 + 0.03 * s * s, lerp(-1.95, -1.55, s)],
      u: [1, 0, 0],
      v: [0, 1, 0],
      a: 0.1 + 0.03 * s,
      b: 0.055 + 0.01 * s,
      square: 3.5,
    }),
    steps(0, 1, 6),
    20,
  );
  revolve(
    kit.skin("dark"),
    [
      [0, 0.075],
      [0.004, 0],
    ],
    [0, -0.585, -1.952],
    axis,
    16,
  );
  firewall(kit);
  cowl(kit);
}

/** Closes the fuselage's front behind the engine, with stiffening beads and screws. */
function firewall(kit: Kit): void {
  const face: Surface = (r, t) => {
    const rim = fuselage(NOSE, t);
    return [rim[0] * r, CENTRE + (rim[1] - CENTRE) * r, NOSE - 0.015 * (1 - r ** 6)];
  };
  outward(kit.skin("head"), face, steps(0.001, 1, 6), steps(0, 1, 56), [0, CENTRE, 0]);
  for (let i = 0; i < 28; i++) {
    const p = fuselage(NOSE, (i + 0.5) / 28);
    revolve(
      kit.skin("chrome"),
      [
        [0, 0.008],
        [0.006, 0.006],
        [0.007, 0],
      ],
      [p[0] * 0.94, CENTRE + (p[1] - CENTRE) * 0.94, NOSE - 0.01],
      [0, 0, -1],
      6,
    );
  }
}

/** The short ring around the heads: an aerofoil section turned about the axis. */
function cowl(kit: Kit): void {
  const section = curve([
    [0, 2.0, 0.646],
    [0.14, 2.1, 0.666],
    [0.3, 2.21, 0.668],
    [0.38, 2.255, 0.657],
    [0.45, 2.278, 0.636],
    [0.5, 2.283, 0.62],
    [0.56, 2.272, 0.604],
    [0.66, 2.22, 0.592],
    [0.85, 2.08, 0.605],
    [0.95, 2.005, 0.625],
    [1, 2.0, 0.646],
  ]);
  const surface = ringSurface((s) => section(s) as [number, number], [0, CENTRE, 0]);
  const around = steps(0, Math.PI * 2, 56);
  const patch = (paint: "trim" | "trimChip" | "head", ss: number[]): void => {
    kit.skin(paint).patch(surface, ss, around, { inward: true });
  };
  patch("trim", [0, 0.07, 0.14, 0.22, 0.3, 0.34]);
  patch("trimChip", [0.34, 0.4, 0.45, 0.5, 0.56]);
  patch("head", [0.56, 0.66, 0.76, 0.85, 0.95, 1]);
  // Screws, and the joint of the two halves.
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) / 18) * Math.PI * 2;
    revolve(
      kit.skin("chrome"),
      [
        [-0.004, 0.01],
        [0.004, 0.007],
        [0.005, 0],
      ],
      round(a, 0.6615, -2.07),
      [Math.sin(a), Math.cos(a), 0],
      6,
    );
  }
  const joint = new Mesher();
  for (const a of [Math.PI / 2, -Math.PI / 2])
    joint.pipe([round(a, 0.645, -2.0), round(a, 0.668, -2.15), round(a, 0.66, -2.245)], 0.0045, 4);
  kit.skin("dark").add(joint, 50);
  // Braces from the ring to the engine.
  const braces = new Mesher();
  for (let k = 0; k < CYLINDERS; k++) {
    const a = ((k + 0.5) / CYLINDERS) * Math.PI * 2;
    braces.pipe([round(a, 0.19, -1.93), round(a, 0.61, -2.04)], 0.011, 6);
  }
  kit.skin("steel").add(braces, 45);
}

/** r: chord, angle out of the plane of turning (radians), thickness share. */
const BLADE = curve([
  [0.13, 0.085, 1.0, 0.45],
  [0.25, 0.115, 0.9, 0.18],
  [0.45, 0.19, 0.64, 0.1],
  [0.72, 0.19, 0.43, 0.08],
  [0.95, 0.165, 0.34, 0.07],
  [1.06, 0.13, 0.3, 0.07],
  [PROP_RADIUS, 0.05, 0.28, 0.07],
]);

/** The blade that points up. It turns towards +x, pulling towards -z. */
const blade: Surface = (r, t) => {
  const [chord, pitch, share] = BLADE(r) as [number, number, number];
  const [along, up] = airfoil(t, share, 0.02);
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const a = (0.45 - along) * chord;
  const u = up * chord;
  return [HUB[0] + c * a + s * u, HUB[1] + r, HUB[2] - s * a + c * u];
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
  const axis: V3 = [0, 0, -1];
  // Hub drum, dome and nuts.
  revolve(
    kit.skin("alloy", shaft),
    [
      [-0.11, 0.07],
      [-0.075, 0.075],
      [-0.07, 0.128],
      [0.055, 0.128],
      [0.07, 0.11],
      [0.075, 0.075],
      [0.14, 0.066],
      [0.175, 0.045],
      [0.19, 0],
    ],
    HUB,
    axis,
    28,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    revolve(
      kit.skin("chrome", shaft),
      [
        [0, 0.012],
        [0.012, 0.01],
        [0.014, 0],
      ],
      [Math.sin(a) * 0.098, CENTRE + Math.cos(a) * 0.098, HUB[2] - 0.07],
      axis,
      6,
    );
  }
  const one = new Skin();
  const tip = new Skin();
  const band = new Skin();
  const ts = eased(0, 0.5, 10);
  for (const half of [ts, ts.map((t) => t + 0.5)]) {
    outward(one, blade, steps(0.13, 0.98, 18), half, [0, CENTRE + 0.55, HUB[2]]);
    outward(band, blade, steps(0.98, 1.02, 1), half, [0, CENTRE + 1.0, HUB[2]]);
    outward(tip, blade, [1.02, 1.06, 1.09, 1.11, PROP_RADIUS], half, [0, CENTRE + 1.07, HUB[2]]);
  }
  // The blade's sleeve in the hub.
  const sleeve = new Skin();
  rod(sleeve, [0, CENTRE + 0.09, HUB[2]], [0, CENTRE + 0.21, HUB[2]], 0.055, 0.055, [1, 0, 0], 16);
  for (const y of [0.19, 0.215])
    revolve(
      sleeve,
      [
        [-0.012, 0.06],
        [-0.008, 0.066],
        [0.008, 0.066],
        [0.012, 0.06],
      ],
      [0, CENTRE + y, HUB[2]],
      [0, 1, 0],
      16,
    );
  for (let k = 0; k < BLADES; k++) {
    const a = (k / BLADES) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const turn = ([x, y, z]: V3): V3 => [c * x + s * y, -s * x + c * y, z];
    const move = (p: V3): V3 => {
      const [x, y] = turn([p[0] - HUB[0], p[1] - HUB[1], 0]);
      return [x + HUB[0], y + HUB[1], p[2]];
    };
    kit.skin("blade", blades).append(one, move, turn);
    kit.skin("whiteOff", blades).append(band, move, turn);
    kit.skin("bladeTip", blades).append(tip, move, turn);
    kit.skin("steel", shaft).append(sleeve, move, turn);
  }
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
