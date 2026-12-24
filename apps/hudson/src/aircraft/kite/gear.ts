/** Undercarriage: leaf-spring main legs, the nose leg with its oleo and torque link, wheels, brakes, spats. */
import { add, Mesher, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { curve, Skin, steps } from "../shape";
import { eased, type Kit, lerp, loft, mirrorX, revolve, rod } from "./kit";

/** Where the tyres touch, and the sim's wheels. */
export const GROUND = -1.35;
export const MAIN = { x: 1.3, z: 0.45, radius: 0.215 } as const;
export const NOSEWHEEL = { z: -1.6, radius: 0.175 } as const;

export interface Gear {
  /** Nose, left, right, as in `Plane.legs`. */
  legs: readonly [Joint, Joint, Joint];
  wheels: readonly [Joint, Joint, Joint];
}

/** A grooved tyre on its hub, `half` wide. */
function wheel(kit: Kit, joint: Joint, at: V3, radius: number, half: number, brake: number): void {
  const r = radius;
  const w = half;
  const tread: [number, number][] = [];
  // Across the tread from the inner shoulder outwards, three grooves.
  for (const centre of [-0.42, 0, 0.42]) {
    const c = centre * w;
    const crown = (u: number): number => r - 0.012 * (u / w) ** 2;
    tread.push(
      [c - 0.011, crown(c - 0.011)],
      [c - 0.007, crown(c) - 0.009],
      [c + 0.007, crown(c) - 0.009],
      [c + 0.011, crown(c + 0.011)],
    );
  }
  const profile: [number, number][] = [
    [-w * 0.55, r * 0.56],
    [-w * 0.9, r * 0.62],
    [-w, r * 0.74],
    [-w * 0.98, r * 0.86],
    [-w * 0.8, r - 0.014],
    ...tread,
    [w * 0.8, r - 0.014],
    [w * 0.98, r * 0.86],
    [w, r * 0.74],
    [w * 0.9, r * 0.62],
    [w * 0.55, r * 0.56],
  ];
  revolve(kit.skin("rubber", joint), profile.toReversed(), at, [1, 0, 0], 30, true);
  // Rim: two dished faces, a cap and its bolts.
  for (const side of [-1, 1]) {
    revolve(
      kit.skin("alloy", joint),
      [
        [w * 0.58, r * 0.58],
        [w * 0.62, r * 0.52],
        [w * 0.3, r * 0.45],
        [w * 0.34, r * 0.2],
        [w * 0.6, r * 0.16],
        [w * 0.72, 0],
      ],
      at,
      [side, 0, 0],
      24,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = add(at, [side * w * 0.36, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32]);
      revolve(
        kit.skin("steel", joint),
        [
          [0, 0.011],
          [0.014, 0.009],
          [0.016, 0],
        ],
        p,
        [side, 0, 0],
        6,
      );
    }
  }
  if (brake !== 0) {
    revolve(
      kit.skin("steel", joint),
      [
        [0, r * 0.3],
        [0, r * 0.53],
        [0.008, r * 0.53],
        [0.008, r * 0.3],
      ],
      add(at, [brake * (w + 0.008), 0, 0]),
      [brake, 0, 0],
      32,
    );
  }
}

/** A teardrop over the wheel, open below, around the axle's place. */
function spat(kit: Kit, joint: Joint, at: V3, radius: number, half: number): void {
  const size = radius / 0.215;
  const shape = curve([
    // along, half width factor, top, centre height
    [-1.5, 0.05, 0.03, 0.02],
    [-1.3, 0.6, 0.5, 0.06],
    [-0.7, 0.95, 1.0, 0.1],
    [0, 1.0, 1.18, 0.12],
    [0.8, 0.92, 1.08, 0.12],
    [1.6, 0.58, 0.66, 0.1],
    [2.3, 0.2, 0.25, 0.08],
    [2.6, 0.03, 0.04, 0.07],
  ]);
  const section = (s: number) => {
    const [wide, top, mid] = shape(s) as [number, number, number];
    return {
      at: add(at, [0, mid * radius, s * radius]) as V3,
      u: [1, 0, 0] as V3,
      v: [0, 1, 0] as V3,
      a: wide * (half + 0.045 * size),
      b: top * radius,
      square: 2.4,
    };
  };
  const cut = (p: V3): number => p[1] - (at[1] - radius * 0.34);
  const stripe = (p: V3): number =>
    Math.min(
      p[1] - at[1] - 0.012 + (p[2] - at[2]) * 0.05,
      at[1] + 0.085 - p[1] - (p[2] - at[2]) * 0.02,
    );
  const along = eased(-1.5, 2.6, 22);
  loft(kit.skin("base", joint), section, along, 28, [cut, (p) => -stripe(p)]);
  loft(kit.skin("band", joint), section, along, 28, [cut, stripe]);
  // Its dark inside.
  loft(
    kit.skin("matt", joint),
    (s) => {
      const c = section(s);
      return { ...c, a: c.a * 0.94, b: c.b * 0.96 };
    },
    steps(-1.45, 2.4, 10),
    24,
    [cut],
    true,
  );
}

export function buildGear(kit: Kit): Gear {
  const legs: Joint[] = [];
  const wheels: Joint[] = [];

  // Nose: the leg slides up the oleo and turns with the steering.
  const axle: V3 = [0, GROUND + NOSEWHEEL.radius, NOSEWHEEL.z];
  const head: V3 = [0, -0.6, NOSEWHEEL.z + 0.09];
  const nose = kit.joint([0, -0.8, head[2] - 0.02], [0, 1, 0]);
  const noseWheel = kit.joint(axle, [1, 0, 0], nose);
  const fixed = new Mesher();
  fixed.pipe([head, [0, -0.86, NOSEWHEEL.z + 0.065]], 0.038, 14);
  fixed.pipe(
    [
      [0, -0.83, NOSEWHEEL.z + 0.069],
      [0, -0.87, NOSEWHEEL.z + 0.063],
    ],
    0.047,
    14,
  );
  // Upper half of the torque link.
  for (const x of [-0.025, 0.025])
    fixed.pipe(
      [
        [x, -0.82, NOSEWHEEL.z + 0.1],
        [x * 0.5, -0.9, NOSEWHEEL.z + 0.18],
      ],
      0.009,
      6,
    );
  kit.skin("steel").add(fixed, 45);
  const piston = new Mesher();
  piston.pipe(
    [
      [0, -0.82, NOSEWHEEL.z + 0.07],
      [0, -0.96, NOSEWHEEL.z + 0.048],
    ],
    0.022,
    14,
  );
  kit.skin("chrome", nose).add(piston, 45);
  const fork = new Mesher();
  fork.pipe(
    [
      [0, -0.95, NOSEWHEEL.z + 0.05],
      [0, -0.99, NOSEWHEEL.z + 0.045],
    ],
    0.034,
    12,
  );
  for (const x of [-0.095, 0.095]) {
    fork.pipe(
      [
        [x * 0.2, -0.97, NOSEWHEEL.z + 0.05],
        [x, -1.02, NOSEWHEEL.z + 0.04],
        [x, axle[1], axle[2]],
      ],
      0.017,
      8,
    );
    fork.pipe(
      [
        [x * 0.8, axle[1], axle[2]],
        [x * 1.2, axle[1], axle[2]],
      ],
      0.022,
      10,
    );
  }
  for (const x of [-0.025, 0.025])
    fork.pipe(
      [
        [x * 0.5, -0.9, NOSEWHEEL.z + 0.18],
        [x, -0.97, NOSEWHEEL.z + 0.085],
      ],
      0.009,
      6,
    );
  kit.skin("steel", nose).add(fork, 45);
  wheel(kit, noseWheel, axle, NOSEWHEEL.radius, 0.062, 0);
  spat(kit, nose, axle, NOSEWHEEL.radius, 0.062);
  legs.push(nose);
  wheels.push(noseWheel);

  for (const side of [-1, 1]) {
    const x = (v: V3): V3 => (side > 0 ? v : mirrorX(v));
    const hub: V3 = [MAIN.x, GROUND + MAIN.radius, MAIN.z];
    const root: V3 = [0.42, -0.56, 0.36];
    const leg = kit.joint(x(root), [0, 0, 1]);
    const spin = kit.joint(x(hub), [1, 0, 0], leg);
    // The spring: a flat, tapered leaf in a gentle bow.
    const skin = new Skin();
    loft(
      skin,
      (s) => ({
        at: [
          lerp(root[0], hub[0] - 0.13, s),
          lerp(root[1], hub[1] + 0.005, s) + 0.07 * s * (1 - s) * 2,
          lerp(root[2], hub[2], s),
        ],
        u: [0, 0, 1],
        v: [0.56, 0.83, 0],
        a: lerp(0.085, 0.05, s),
        b: lerp(0.028, 0.017, s),
        square: 3,
      }),
      steps(0, 1, 14),
      16,
    );
    kit.skin("base", leg).append(skin, x, x);
    const metal = new Mesher();
    metal.pipe([x([hub[0] - 0.16, hub[1], hub[2]]), x([hub[0] + 0.02, hub[1], hub[2]])], 0.026, 12);
    metal.box(x([hub[0] - 0.13, hub[1] + 0.005, hub[2]]), [0.025, 0.04, 0.055], 0.008);
    // Caliper over the disc, and the brake line along the leg.
    metal.box(x([hub[0] - 0.11, hub[1] + 0.02, hub[2] + 0.1]), [0.03, 0.038, 0.045], 0.012);
    kit.skin("steel", leg).add(metal, 40);
    const line = new Mesher();
    line.pipe(
      [
        x([0.45, -0.57, 0.45]),
        x([0.8, -0.78, 0.5]),
        x([1.15, -1.07, 0.52]),
        x([1.19, -1.11, 0.55]),
      ],
      0.0055,
      5,
    );
    kit.skin("dark", leg).add(line, 50);
    // Fairing where the leg leaves the belly.
    const fair = new Skin();
    rod(
      fair,
      [0.36, -0.53, 0.36],
      [0.64, -0.69, 0.385],
      (s) => lerp(0.17, 0.095, s),
      (s) => lerp(0.07, 0.03, s),
      [0, 0, 1],
      20,
      4,
    );
    kit.skin("base").append(fair, x, x);
    wheel(kit, spin, x(hub), MAIN.radius, 0.078, -side);
    spat(kit, leg, x(hub), MAIN.radius, 0.078);
    legs.push(leg);
    wheels.push(spin);
  }
  return {
    legs: legs as unknown as Gear["legs"],
    wheels: wheels as unknown as Gear["wheels"],
  };
}
