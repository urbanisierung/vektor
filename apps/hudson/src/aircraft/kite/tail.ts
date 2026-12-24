/** Fin with rudder, dorsal fillet, tailplane with elevator and trim tab. */
import { Mesher, sub, unit, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { airfoil, curve, steps, type Surface } from "../shape";
import { eased, type Kit, lerp, loft, outward, revolve, ribbon } from "./kit";
import { FINCAP } from "./livery";

/** Height: leading edge, hinge and trailing edge along z. */
const FIN = curve([
  [0.3, 3.55, 4.56, 5.04],
  [0.55, 3.9, 4.6, 5.07],
  [1.0, 4.22, 4.72, 5.1],
  [1.35, 4.47, 4.81, 5.11],
  [1.52, 4.6, 4.86, 5.09],
  [1.6, 4.76, 4.9, 5.03],
]);
const fin = (y: number): [number, number, number] => FIN(y) as [number, number, number];

/** Tailplane: |x|: leading edge and trailing edge along z. The hinge is straight. */
const PLANE = curve([
  [0, 4.0, 5.04],
  [0.6, 4.1, 5.03],
  [1.3, 4.25, 5.02],
  [1.6, 4.34, 5.0],
  [1.72, 4.45, 4.96],
  [1.78, 4.62, 4.86],
]);
const PLANE_Y = 0.23;
const PLANE_HINGE = 4.68;
const HALF = 1.78;

/** Half thickness of a symmetric section at `share` of the chord, times the chord. */
const thick = (share: number, chord: number, thickness: number): number =>
  airfoil(0.5 - Math.acos(1 - 2 * share) / (2 * Math.PI), thickness, 0)[1] * chord;

export interface Tail {
  rudder: Joint;
  elevator: Joint;
}

const hinge = (y: number): V3 => [0, y, fin(y)[1]];

// Rudder: a rounded nose at the hinge, thinning to the trailing edge. k -1..1, nose at 0.
const rudderSkin: Surface = (y, k) => {
  const [front, at, back] = fin(y);
  const chord = back - front;
  const half = thick((at - front) / chord, chord, 0.085) * 0.95;
  const u = Math.abs(k);
  const nose = Math.min(1, u / 0.2);
  const z = at + 0.006 + (back - at - 0.006) * Math.max(0, (u - 0.2) / 0.8) - 0.012 * (1 - nose);
  const w = u < 0.2 ? Math.sin((nose * Math.PI) / 2) : lerp(1, 0.04, (u - 0.2) / 0.8);
  // Beads pressed into the skin stiffen it.
  const bead = u > 0.3 && u < 0.9 ? 0.0022 * Math.max(0, Math.sin(y * Math.PI * 14)) ** 6 : 0;
  return [Math.sign(k) * (half * w + bead), y, z];
};

// Fin, fixed part: from the nose of the section to the hinge, both sides.
const finSkin: Surface = (y, k) => {
  const [front, at, back] = fin(y);
  const chord = back - front;
  const share = ((at - front - 0.012) / chord) * Math.abs(k) ** 2;
  const rib = 1 + 0.05 * Math.max(0, Math.sin(y * Math.PI * 9)) * Math.abs(k);
  return [Math.sign(k) * thick(share, chord, 0.085) * rib, y, front + share * chord];
};

export function buildTail(kit: Kit): Tail {
  const rudder = kit.joint(hinge(0.9), unit(sub(hinge(1.5), hinge(0.4))));
  const elevator = kit.joint([0, PLANE_Y, PLANE_HINGE], [1, 0, 0]);

  const ys = [...steps(0.34, 1.45, 18), ...steps(1.45, 1.6, 6).slice(1)];
  const sides = eased(-1, 1, 24);
  outward(kit.skin("base"), finSkin, ys, sides, [0, 0.95, 4.5], [(p) => -FINCAP(p)]);
  outward(kit.skin("band"), finSkin, ys, sides, [0, 0.95, 4.5], [FINCAP]);
  // Its back wall in the gap.
  const wall = new Mesher();
  const top = new Mesher();
  for (let i = 1; i < ys.length; i++) {
    const [a, b] = [ys[i - 1]!, ys[i]!];
    wall.face([finSkin(a, -1), finSkin(a, 1), finSkin(b, 1), finSkin(b, -1)], [0, 0, 1]);
  }
  for (let i = 1; i <= 12; i++) {
    const [a, b] = [(i - 1) / 12, i / 12];
    top.face([finSkin(1.6, -a), finSkin(1.6, a), finSkin(1.6, b), finSkin(1.6, -b)], [0, 1, 0]);
  }
  kit.skin("gap").add(wall, 0);
  kit.skin("band").add(top, 0);

  const mys = [...steps(0.4, 1.45, 42), ...steps(1.45, 1.585, 5).slice(1)];
  const ks = [...steps(-1, -0.2, 6), ...steps(-0.2, 0.2, 8).slice(1), ...steps(0.2, 1, 6).slice(1)];
  outward(kit.skin("base", rudder), rudderSkin, mys, ks, [0, 0.95, 4.9], [(p) => -FINCAP(p)]);
  outward(kit.skin("band", rudder), rudderSkin, mys, ks, [0, 0.95, 4.9], [FINCAP]);
  const ends = new Mesher();
  for (const [y, out] of [
    [0.4, -1],
    [1.585, 1],
  ] as const)
    ends.face(
      ks.map((k) => rudderSkin(y, k)),
      [0, out, 0],
    );
  kit.skin("base", rudder).add(ends, 0);

  // Dorsal fillet running forward from the fin.
  loft(
    kit.skin("base"),
    (s) => {
      const z = lerp(2.75, 4.05, s);
      const spine = curve([
        [2.6, 0.53],
        [3.6, 0.44],
        [4.1, 0.42],
      ])(z)[0]!;
      const high = 0.24 * s ** 2.2 + 0.006;
      return {
        at: [0, spine - 0.02, z],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: 0.028 * Math.min(1, s * 4) + 0.004,
        b: high,
        square: 1.6,
      };
    },
    steps(0, 1, 16),
    12,
  );

  tailplane(kit, elevator);

  // Tail cone tip with its light's seat.
  revolve(
    kit.skin("base"),
    [
      [0, 0.048],
      [0.05, 0.038],
      [0.07, 0.02],
    ],
    [0, 0.275, 4.98],
    [0, 0, 1],
    14,
  );
  return { rudder, elevator };
}

/** Of the tailplane at `x`: leading and trailing edge. */
const span = (x: number): [number, number] => PLANE(Math.abs(x)) as [number, number];
/** Positive on the tailplane's coloured tips. */
const tip = (p: V3): number => Math.abs(p[0]) - 1.5 + (p[2] - 4.6) * 0.25;

function tailplane(kit: Kit, elevator: Joint): void {
  const xs = [...steps(0, 1.55, 14), ...eased(1.55, HALF, 10).slice(1)];
  const half = (x: number, share: number): number => {
    const [front, back] = span(x);
    const taper =
      Math.abs(x) > 1.6
        ? Math.sqrt(Math.max(0.05, 1 - ((Math.abs(x) - 1.6) / (HALF - 1.6)) ** 2))
        : 1;
    return thick(share, back - front, 0.085) * taper;
  };
  // Fixed part, k -1 bottom .. 1 top, nose at 0.
  const fixed: Surface = (x, k) => {
    const [front, back] = span(x);
    const share = ((PLANE_HINGE - 0.014 - front) / (back - front)) * k * k;
    return [x, PLANE_Y + Math.sign(k) * half(x, share), front + share * (back - front)];
  };
  // Elevator, k -1 bottom .. 1 top, rounded nose at 0.
  const moving: Surface = (x, k) => {
    const [front, back] = span(x);
    const h = half(x, (PLANE_HINGE - front) / (back - front));
    const u = Math.abs(k);
    const nose = Math.min(1, u / 0.2);
    const z0 = Math.min(PLANE_HINGE + 0.006, back - 0.03);
    const z = z0 + (back - z0) * Math.max(0, (u - 0.2) / 0.8) - 0.012 * (1 - nose);
    const w = u < 0.2 ? Math.sin((nose * Math.PI) / 2) : lerp(1, 0.05, (u - 0.2) / 0.8);
    return [x, PLANE_Y + Math.sign(k) * h * w, z];
  };
  const ks = [...steps(-1, -0.2, 6), ...steps(-0.2, 0.2, 8).slice(1), ...steps(0.2, 1, 6).slice(1)];
  const planeSkin = kit.skin("base");
  const elevatorSkin = kit.skin("base", elevator);
  for (const side of [-1, 1]) {
    const sx = xs.map((x) => x * side);
    outward(planeSkin, fixed, sx, eased(-1, 1, 20), [side * 0.8, PLANE_Y, 4.4], [(p) => -tip(p)]);
    outward(kit.skin("band"), fixed, sx, eased(-1, 1, 20), [side * 0.8, PLANE_Y, 4.4], [tip]);
    // The elevator stops short of the middle, where the rudder swings.
    const ex = sx.map((x) => side * Math.max(0.09, Math.abs(x)));
    outward(elevatorSkin, moving, ex, ks, [side * 0.8, PLANE_Y, 4.85], [(p) => -tip(p)]);
    outward(kit.skin("band", elevator), moving, ex, ks, [side * 0.8, PLANE_Y, 4.85], [tip]);
    const wall = new Mesher();
    for (let i = 1; i < xs.length; i++) {
      const [a, b] = [side * xs[i - 1]!, side * xs[i]!];
      wall.face([fixed(a, -1), fixed(a, 1), fixed(b, 1), fixed(b, -1)], [0, 0, 1]);
    }
    kit.skin("gap").add(wall, 0);
    const end = new Mesher();
    end.face(
      ks.map((k) => moving(side * 0.09, k)),
      [-side, 0, 0],
    );
    elevatorSkin.add(end, 0);
  }
  // Trim tab on the right elevator: its gap, top and bottom, and the push rod.
  const lines = new Mesher();
  for (const k of [-1, 1]) {
    const face: Surface = (x, z) => {
      const share = (z - PLANE_HINGE) / (span(x)[1] - PLANE_HINGE);
      return moving(x, k * lerp(0.2, 1, share));
    };
    const flipped: Surface = k > 0 ? (x, z) => face(-x, z) : face;
    const sx = k > 0 ? -1 : 1;
    const run = (a: [number, number], b: [number, number]): void =>
      ribbon(
        lines,
        flipped,
        steps(0, 1, 8).map((u): [number, number] => [
          lerp(a[0], b[0], u) * sx,
          lerp(a[1], b[1], u),
        ]),
        0.005,
        0.0016,
        [1e-3, 1e-3],
        0.04,
      );
    run([0.2, 4.9], [0.85, 4.9]);
    run([0.2, 4.9], [0.2, 5.02]);
    run([0.85, 4.9], [0.85, 5.02]);
  }
  kit.skin("gap", elevator).add(lines, 0);
  const rods = new Mesher();
  const foot = moving(0.5, -0.5);
  rods.pipe([foot, [0.5, foot[1] - 0.05, foot[2] + 0.03], [0.5, foot[1] - 0.006, 4.93]], 0.005, 5);
  kit.skin("steel", elevator).add(rods, 40);
}
