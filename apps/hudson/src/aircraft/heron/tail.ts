/** The square fin with its rudder, the small ventral fin, the braced tailplane with elevator and trim tab. */
import { Mesher, sub, unit, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { airfoil, curve, steps, type Surface } from "../shape";
import { drape, eased, lerp, loft, outward, revolve, ribbon, rod } from "../kite/kit";
import { FINCAP, type Kit, lettering } from "./kit";
import { sideAt } from "./shape";

/** Height: leading edge, hinge and trailing edge along z. */
const FIN = curve([
  [0.3, 3.3, 4.45, 5.0],
  [0.5, 3.72, 4.48, 5.04],
  [0.7, 3.92, 4.5, 5.07],
  [1.45, 4.14, 4.56, 5.08],
  [1.55, 4.19, 4.58, 5.07],
  [1.6, 4.3, 4.6, 5.03],
]);
const fin = (y: number): [number, number, number] => FIN(y) as [number, number, number];
const FIN_TOP = 1.6;

/** Tailplane at |x|: leading and trailing edge along z. The hinge is straight. */
const PLANE = curve([
  [0, 3.96, 5.0],
  [0.6, 4.05, 5.0],
  [1.65, 4.12, 5.0],
  [1.79, 4.17, 4.98],
  [1.86, 4.3, 4.9],
]);
export const PLANE_Y = 0.25;
const PLANE_HINGE = 4.6;
const HALF = 1.86;

const thick = (share: number, chord: number, thickness: number): number =>
  airfoil(0.5 - Math.acos(1 - 2 * share) / (2 * Math.PI), thickness, 0)[1] * chord;

export interface Tail {
  rudder: Joint;
  elevator: Joint;
}

const hinge = (y: number): V3 => [0, y, fin(y)[1]];
const rudderHalf = (y: number): number => {
  const [front, at, back] = fin(y);
  return thick((at - front) / (back - front), back - front, 0.075) * 0.95;
};

const rudderSkin: Surface = (y, k) => {
  const [, at, back] = fin(y);
  const u = Math.abs(k);
  const nose = Math.min(1, u / 0.2);
  const z = at + 0.006 + (back - at - 0.006) * Math.max(0, (u - 0.2) / 0.8) - 0.012 * (1 - nose);
  const w = u < 0.2 ? Math.sin((nose * Math.PI) / 2) : lerp(1, 0.05, (u - 0.2) / 0.8);
  const bead = u > 0.3 && u < 0.9 ? 0.0028 * Math.max(0, Math.sin(y * Math.PI * 13)) ** 6 : 0;
  return [Math.sign(k) * (rudderHalf(y) * w + bead), y, z];
};

const finSkin: Surface = (y, k) => {
  const [front, at, back] = fin(y);
  const chord = back - front;
  const share = ((at - front - 0.012) / chord) * Math.abs(k) ** 2;
  const rib = 1 + 0.06 * Math.max(0, Math.sin(y * Math.PI * 8)) * Math.abs(k);
  return [Math.sign(k) * thick(share, chord, 0.075) * rib, y, front + share * chord];
};

export function buildTail(kit: Kit): Tail {
  const rudder = kit.joint(hinge(0.9), unit(sub(hinge(1.5), hinge(0.5))));
  const elevator = kit.joint([0, PLANE_Y, PLANE_HINGE], [1, 0, 0]);

  const ys = [...steps(0.32, 1.45, 12), 1.5, 1.55, 1.575, FIN_TOP];
  const sides = eased(-1, 1, 18);
  outward(kit.skin("upper"), finSkin, ys, sides, [0, 0.95, 4.4], [(p) => -FINCAP(p)]);
  outward(kit.skin("trim"), finSkin, ys, sides, [0, 0.95, 4.4], [FINCAP]);
  const wall = new Mesher();
  const top = new Mesher();
  for (let i = 1; i < ys.length; i++) {
    const [a, b] = [ys[i - 1]!, ys[i]!];
    wall.face([finSkin(a, -1), finSkin(a, 1), finSkin(b, 1), finSkin(b, -1)], [0, 0, 1]);
  }
  for (let i = 1; i <= 12; i++) {
    const [a, b] = [(i - 1) / 12, i / 12];
    top.face(
      [finSkin(FIN_TOP, -a), finSkin(FIN_TOP, a), finSkin(FIN_TOP, b), finSkin(FIN_TOP, -b)],
      [0, 1, 0],
    );
  }
  kit.skin("gap").add(wall, 0);
  kit.skin("trim").add(top, 0);

  const mys = [...steps(0.43, 1.45, 32), 1.5, 1.55, 1.575, FIN_TOP];
  const ks = [...steps(-1, -0.2, 5), ...steps(-0.2, 0.2, 6).slice(1), ...steps(0.2, 1, 5).slice(1)];
  outward(kit.skin("upper", rudder), rudderSkin, mys, ks, [0, 0.95, 4.85], [(p) => -FINCAP(p)]);
  outward(kit.skin("trim", rudder), rudderSkin, mys, ks, [0, 0.95, 4.85], [FINCAP]);
  const ends = new Mesher();
  for (const [y, out] of [
    [0.43, -1],
    [FIN_TOP, 1],
  ] as const)
    ends.face(
      ks.map((k) => rudderSkin(y, k)),
      [0, out, 0],
    );
  kit.skin("trim", rudder).add(ends, 0);

  // Leading edge's cuff, and the dorsal fillet running forward from the fin.
  loft(
    kit.skin("upper"),
    (s) => {
      const z = lerp(2.7, 3.95, s);
      const spine = curve([
        [2.4, 0.67],
        [3.3, 0.51],
        [4.0, 0.43],
      ])(z)[0]!;
      return {
        at: [0, spine - 0.02, z],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: 0.03 * Math.min(1, s * 4) + 0.004,
        b: 0.3 * s ** 2.4 + 0.006,
        square: 1.6,
      };
    },
    steps(0, 1, 16),
    12,
  );

  ventral(kit);
  tailplane(kit, elevator);
  finLetters(kit);

  revolve(
    kit.skin("upper"),
    [
      [0, 0.048],
      [0.05, 0.038],
      [0.07, 0.02],
    ],
    [0, 0.258, 4.98],
    [0, 0, 1],
    14,
  );
  return { rudder, elevator };
}

/** The small fin under the tail, with a rubbing strip along its foot. */
function ventral(kit: Kit): void {
  const foot = curve([
    [3.55, -0.2],
    [4.0, -0.2],
    [4.55, -0.21],
    [4.82, 0.05],
  ]);
  const root = curve([
    [3.55, -0.2],
    [4.4, 0.0],
    [5.0, 0.15],
  ]);
  const skinAt: Surface = (z, k) => {
    const low = Math.min(foot(z)[0]!, root(z)[0]! - 0.004);
    const high = root(z)[0]! + 0.03;
    const u = Math.abs(k);
    const half = 0.014 * Math.min(1, (z - 3.53) * 6, (4.84 - z) * 7);
    return [
      Math.sign(k) * half * Math.sin((Math.min(1, (1 - u) * 6) * Math.PI) / 2),
      lerp(high, low, u),
      z,
    ];
  };
  outward(kit.skin("trim"), skinAt, steps(3.55, 4.82, 20), eased(-1, 1, 14), [0, -0.05, 4.3]);
  const strip = new Mesher();
  strip.pipe(
    steps(3.6, 4.8, 16).map((z): V3 => [0, Math.min(foot(z)[0]!, root(z)[0]!), z]),
    0.008,
    6,
  );
  kit.skin("alloy").add(strip, 50);
}

/** The registration on both sides of the rear fuselage. */
function finLetters(kit: Kit): void {
  const size = 0.21;
  const { width, shapes } = lettering(size);
  const z0 = 2.2;
  const mesher = new Mesher();
  for (const side of [-1, 1])
    for (const polygon of shapes)
      drape(
        mesher,
        polygon,
        (u, v) => {
          const z = side < 0 ? z0 + u : z0 + width - u;
          const y = 0.22 + (z - z0) * 0.02 + v;
          return [side * (sideAt(z, y) + 0.003), y, z];
        },
        () => [side, 0.3, 0],
        0.08,
      );
  kit.skin("letter").add(mesher, 0);
}

const span = (x: number): [number, number] => PLANE(Math.abs(x)) as [number, number];
const tip = (p: V3): number => Math.abs(p[0]) - 1.54;

function tailplane(kit: Kit, elevator: Joint): void {
  const xs = [...steps(0, 1.62, 14), ...eased(1.62, HALF, 10).slice(1)];
  const half = (x: number, share: number): number => {
    const [front, back] = span(x);
    const a = Math.abs(x);
    const taper = a > 1.68 ? Math.sqrt(Math.max(0.05, 1 - ((a - 1.68) / (HALF - 1.68)) ** 2)) : 1;
    return thick(share, back - front, 0.075) * taper;
  };
  const fixed: Surface = (x, k) => {
    const [front, back] = span(x);
    const share = ((PLANE_HINGE - 0.014 - front) / (back - front)) * k * k;
    return [x, PLANE_Y + Math.sign(k) * half(x, share), front + share * (back - front)];
  };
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
  const ks = [...steps(-1, -0.2, 5), ...steps(-0.2, 0.2, 6).slice(1), ...steps(0.2, 1, 5).slice(1)];
  for (const side of [-1, 1]) {
    const sx = xs.map((x) => x * side);
    const inside: V3 = [side * 0.8, PLANE_Y, 4.35];
    outward(kit.skin("wing"), fixed, sx, eased(-1, 1, 14), inside, [(p) => -tip(p)]);
    outward(kit.skin("trim"), fixed, sx, eased(-1, 1, 14), inside, [tip]);
    const ex = sx.map((x) => side * Math.max(0.09, Math.abs(x)));
    const back: V3 = [side * 0.8, PLANE_Y, 4.8];
    outward(kit.skin("wing", elevator), moving, ex, ks, back, [(p) => -tip(p)]);
    outward(kit.skin("trim", elevator), moving, ex, ks, back, [tip]);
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
    kit.skin("wing", elevator).add(end, 0);
    // Braces: to the fin above, to the fuselage below.
    for (const z of [4.3, 4.5]) {
      rod(
        kit.skin("steel"),
        [side * 0.035, 0.82, z],
        [side * 1.1, PLANE_Y + 0.02, z],
        0.022,
        0.008,
      );
      rod(
        kit.skin("steel"),
        [side * sideAt(z, 0.12) * 0.9, 0.1, z],
        [side * 1.0, PLANE_Y - 0.02, z],
        0.022,
        0.008,
      );
    }
  }
  // Trim tab on the right elevator, and its push rod.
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
        0.0018,
        [1e-3, 1e-3],
        0.04,
      );
    run([0.2, 4.83], [0.9, 4.83]);
    run([0.2, 4.83], [0.2, 4.98]);
    run([0.9, 4.83], [0.9, 4.98]);
  }
  kit.skin("gap", elevator).add(lines, 0);
  const rods = new Mesher();
  const foot = moving(0.5, -0.45);
  rods.pipe([foot, [0.5, foot[1] - 0.05, foot[2] + 0.03], [0.5, foot[1] - 0.006, 4.86]], 0.005, 5);
  kit.skin("steel", elevator).add(rods, 40);
}
