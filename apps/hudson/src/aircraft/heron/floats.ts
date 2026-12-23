/**
 * The floats: V bottom with a step, chines, rounded deck, what a float carries, the struts and wires that hold them, and
 * the water rudders.
 */
import { add, Mesher, scale, sub, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { curve, Skin, steps, type Surface } from "../shape";
import { eased, lerp, loft, mirrorX, outward, revolve, rod } from "../kite/kit";
import type { Kit } from "./kit";
import type { PaintName } from "./materials";
import { sideAt } from "./shape";

/** Of each float's middle, from the sim. */
export const APART = 1.25;
const BOW = -2.75;
const STEP = 0.3;
export const STERN = 2.2;
const WATER = -1.35;

/** z: keel, chine, half beam, deck's edge. The keel's line is the sim's. */
type Lines = [number, number, number, number];
const FORE = curve([
  [BOW, -1.175, -1.155, 0.025, -1.12],
  [-2.62, -1.27, -1.215, 0.125, -1.11],
  [-2.4, -1.36, -1.265, 0.205, -1.105],
  [-1.5, -1.58, -1.465, 0.305, -1.115],
  [-0.6, -1.64, -1.515, 0.32, -1.125],
  [STEP, -1.64, -1.52, 0.315, -1.135],
]);
const AFT = curve([
  [STEP, -1.565, -1.49, 0.315, -1.135],
  [1.1, -1.525, -1.46, 0.285, -1.155],
  [1.8, -1.48, -1.425, 0.23, -1.175],
  [STERN, -1.455, -1.405, 0.19, -1.19],
]);
type Hull = (z: number) => number[];

/** Bands of a half section: 0 bottom (keel to chine), 1 side, 2 deck (edge to middle). `k` 0..1 along it. */
const section = (lines: Lines, band: number, k: number): readonly [number, number] => {
  const [keel, chine, half, deck] = lines;
  // The bottom is hollow towards the chine, which throws the spray down.
  if (band === 0) return [half * k, lerp(keel, chine, 0.6 * k + 0.4 * k ** 3)];
  const edge = deck - 0.035;
  if (band === 1) return [half * (0.985 + 0.035 * Math.sin(Math.PI * k)), lerp(chine, edge, k)];
  const a = (k * Math.PI) / 2;
  return [
    half * 0.985 * Math.max(0, Math.cos(a)) ** 0.45,
    edge + 0.072 * Math.max(0, Math.sin(a)) ** 0.55,
  ];
};
const surfaceOf =
  (hull: Hull, band: number, side: number): Surface =>
  (z, k) => {
    const [x, y] = section(hull(z) as Lines, band, k);
    return [APART + side * x, y, z];
  };
const linesAt = (z: number): Lines => (z <= STEP ? FORE(z) : AFT(z)) as Lines;
/** A point on the deck of the right float, `x` from its middle. */
const onDeck = (x: number, z: number): V3 => {
  const [, , half, deck] = linesAt(z);
  const r = Math.min(0.995, Math.abs(x) / (half * 0.985));
  const a = Math.acos(r ** (1 / 0.45));
  return [APART + x, deck - 0.035 + 0.072 * Math.sin(a) ** 0.55, z];
};

const below = (y: number) => (p: V3) => y - p[1];
const above = (y: number) => (p: V3) => p[1] - y;
/** The scum's upper edge is ragged. */
const ragged = (p: V3): number =>
  WATER + 0.016 + 0.009 * Math.sin(p[2] * 23) * Math.sin(p[2] * 7.3 + p[0]);
/** A band of the section at `z`, as points. */
const ring = (hull: Hull, z: number, band: number, side: number): V3[] =>
  steps(0, 1, 6).map((k) => surfaceOf(hull, band, side)(z, k));

/** Both floats share shapes, built on the right and moved over: symmetric about their own middle. */
function shell(out: (paint: PaintName) => Skin): void {
  for (const [hull, from, to, count] of [
    [FORE, BOW, STEP, 28],
    [AFT, STEP, STERN, 10],
  ] as const) {
    const zs = steps(from, to, count);
    const middle: V3 = [APART, -1.33, (from + to) / 2];
    for (const side of [-1, 1]) {
      outward(out("bottom"), surfaceOf(hull, 0, side), zs, steps(0, 1, 4), middle);
      const flank = surfaceOf(hull, 1, side);
      const ks = steps(0, 1, 3);
      outward(out("floatWet"), flank, zs, ks, middle, [below(WATER - 0.012)]);
      const fine = steps(from, to, count * 2);
      outward(out("scum"), flank, fine, ks, middle, [
        above(WATER - 0.012),
        (p) => ragged(p) - p[1],
      ]);
      outward(out("float"), flank, fine, ks, middle, [(p) => p[1] - ragged(p)]);
      outward(out("float"), surfaceOf(hull, 2, side), zs, eased(0, 1, 6), middle);
    }
  }
  const ends = new Mesher();
  for (const side of [-1, 1]) {
    // Transom and the nose's tip: fans to the middle line.
    for (const [hull, z, towards] of [
      [AFT, STERN, 1],
      [FORE, BOW, -1],
    ] as const) {
      const centre: V3 = [APART, linesAt(z)[3] - 0.02, z];
      for (let band = 0; band < 3; band++) {
        const points = ring(hull, z, band, side);
        for (let i = 1; i < points.length; i++)
          ends.face([centre, points[i - 1]!, points[i]!], [0, 0, towards]);
      }
    }
    // The step's wall.
    for (let band = 0; band < 2; band++) {
      const [a, b] = [ring(FORE, STEP, band, side), ring(AFT, STEP, band, side)];
      for (let i = 1; i < a.length; i++) ends.face([a[i - 1]!, a[i]!, b[i]!, b[i - 1]!], [0, 0, 1]);
    }
  }
  out("floatWet").add(ends, 0);
}

/** A thin rail along a line of the float. */
function rail(mesher: Mesher, at: (z: number) => V3, radius: number, from = BOW, to = STERN): void {
  for (const [a, b] of [
    [from, Math.min(to, STEP)],
    [Math.max(from, STEP + 0.001), to],
  ] as const)
    if (b > a) mesher.pipe(steps(a, b, Math.ceil((b - a) / 0.27)).map(at), radius, 6);
}

function dome(skin: Skin, at: V3, axis: V3, radius: number, high: number, segments = 5): void {
  revolve(
    skin,
    [
      [-0.004, radius],
      [high, radius * 0.6],
      [high, 0],
    ],
    at,
    axis,
    segments,
  );
}

/** What is screwed to one float. */
function fittings(out: (paint: PaintName) => Skin): void {
  const alloy = new Mesher();
  const rubber = new Mesher();
  for (const side of [-1, 1]) {
    rail(alloy, (z) => surfaceOf(z <= STEP ? FORE : AFT, 0, side)(z, 1), 0.011, -2.62);
    rail(rubber, (z) => surfaceOf(z <= STEP ? FORE : AFT, 1, side)(z, 0.98), 0.016, -2.68);
    // Rivets under the deck's edge and above the chine.
    for (let z = -2.4; z < STERN - 0.05; z += 0.16)
      for (const k of [0.1, 0.86]) {
        const p = surfaceOf(z <= STEP ? FORE : AFT, 1, side)(z, k);
        revolve(
          out("alloy"),
          [
            [-0.001, 0.0075],
            [0.0045, 0],
          ],
          p,
          [side, 0, 0],
          5,
        );
      }
  }
  rail(alloy, (z) => [APART, linesAt(z)[0] - 0.004, z], 0.014, -2.6);
  // Seams over the bulkheads: a strap down the side and over the deck.
  for (const z of [-2.15, -1.45, -0.65, 0.95, 1.65])
    for (const side of [-1, 1]) {
      const hull = z <= STEP ? FORE : AFT;
      const path = [
        ...steps(0, 1, 4).map((k) => surfaceOf(hull, 1, side)(z, k)),
        ...steps(0.1, 1, 8).map((k) => surfaceOf(hull, 2, side)(z, k)),
      ];
      alloy.pipe(path, 0.0045, 3);
    }
  out("alloy").add(alloy, 50);
  out("rubber").add(rubber, 50);

  // Hatches over the watertight parts.
  for (const z of [-2.0, -1.15, 0.15, 1.3, 1.9]) {
    const at = onDeck(0, z);
    revolve(
      out("alloy"),
      [
        [-0.01, 0.092],
        [0.01, 0.088],
        [0.012, 0.07],
        [0.006, 0.066],
        [0.008, 0.02],
        [0.008, 0],
      ],
      at,
      [0, 1, 0],
      18,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      dome(
        out("chrome"),
        add(at, [Math.cos(a) * 0.078, 0.01, Math.sin(a) * 0.078]),
        [0, 1, 0],
        0.006,
        0.004,
        5,
      );
    }
    const pull = new Mesher();
    pull.pipe(
      [
        add(at, [-0.03, 0.008, 0]),
        add(at, [-0.024, 0.024, 0]),
        add(at, [0.024, 0.024, 0]),
        add(at, [0.03, 0.008, 0]),
      ],
      0.006,
      5,
    );
    out("chrome").add(pull, 50);
  }
  // Cleats at bow, middle and stern.
  for (const [x, z] of [
    [0, -2.42],
    [-0.19, -0.45],
    [0.19, -0.45],
    [0, 1.62],
  ] as const) {
    const at = onDeck(x, z);
    const cleat = new Mesher();
    for (const dz of [-0.028, 0.028])
      cleat.pipe([add(at, [0, -0.008, dz]), add(at, [0, 0.038, dz * 0.7])], 0.011, 6);
    cleat.pipe(
      [
        add(at, [0, 0.03, -0.085]),
        add(at, [0, 0.042, -0.04]),
        add(at, [0, 0.042, 0.04]),
        add(at, [0, 0.03, 0.085]),
      ],
      0.012,
      6,
    );
    cleat.box(add(at, [0, 0.002, 0]), [0.028, 0.006, 0.05], 0.004);
    out("chrome").add(cleat, 45);
  }
  // Bumper on the nose.
  loft(
    out("rubber"),
    (s) => {
      const z = BOW - 0.065 + 0.3 * s;
      const lines = linesAt(Math.max(BOW, z));
      const grow = Math.sin(Math.min(1, s * 1.6) * (Math.PI / 2)) ** 0.6;
      return {
        at: [APART, lerp(-1.135, -1.13, s), z],
        u: [1, 0, 0],
        v: [0, 1, 0],
        a: (lines[2] + 0.022) * grow + 0.004,
        b: 0.04 * grow + 0.004,
        square: 2.4,
      };
    },
    [0, 0.04, 0.12, 0.25, 0.4, 0.55, 0.62],
    20,
  );
}

function walkway(out: (paint: PaintName) => Skin): void {
  for (const side of [-1, 1])
    for (const [hull, from, to] of [
      [FORE, -1.02, -0.62],
      [FORE, -0.28, -0.02],
      [AFT, 0.34, 1.05],
    ] as const)
      outward(out("tread"), surfaceOf(hull, 2, side), steps(from, to, 6), steps(0.3, 1, 5), [
        APART,
        -1.4,
        (from + to) / 2,
      ]);
}

/** Raised a little, so that it lies on the deck. */
function lifted(out: (paint: PaintName) => Skin, by: number): (paint: PaintName) => Skin {
  const temporary = new Skin();
  walkway(() => temporary);
  out("tread").append(temporary, ([x, y, z]) => [x, y + by, z]);
  return out;
}

/** The mooring line, coiled on the left float's foredeck and made fast at the bow cleat. */
function mooring(kit: Kit): void {
  const centre: V3 = onDeck(0, -1.7);
  const path: V3[] = [];
  const turns = 3.6;
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const a = u * turns * Math.PI * 2;
    const r = 0.165 - 0.085 * u + 0.008 * Math.sin(a * 2.3);
    const p = onDeck(Math.cos(a) * r, centre[2] + Math.sin(a) * r * 1.15);
    path.push([p[0], p[1] + 0.016 + 0.008 * u + 0.004 * Math.sin(a * 1.7), p[2]]);
  }
  path.reverse();
  for (const [x, z] of [
    [0.07, -1.9],
    [0.05, -2.15],
    [0.01, -2.4],
  ] as const)
    path.push(add(onDeck(x, z), [0, 0.022, 0]));
  const rope = new Mesher();
  rope.pipe(path, 0.0135, 6);
  // It lies on the left float.
  kit.skin("rope").append(new Skin().add(rope, 60), ([x, y, z]) => [-x, y, z], mirrorX);
}

/** A strut of streamlined section with a fitting at each end. */
function strut(kit: Kit, a: V3, b: V3, chord: number, thick: number): void {
  rod(kit.skin("float"), a, b, chord, thick, [0, 0, 1], 16);
  for (const [end, to] of [
    [a, b],
    [b, a],
  ] as const) {
    const along = scale(sub(to, end), 0.09 / Math.hypot(...sub(to, end)));
    rod(
      kit.skin("alloy"),
      end,
      add(end, along),
      (s) => chord * (1.35 - 0.3 * s),
      (s) => thick * (1.45 - 0.4 * s),
      [0, 0, 1],
      12,
    );
    for (const dz of [-1, 1])
      dome(
        kit.skin("chrome"),
        add(end, [Math.sign(end[0]) * thick, 0.025, dz * chord * 0.9]),
        [Math.sign(end[0]), 0.5, 0],
        0.011,
        0.008,
      );
  }
}

function gear(kit: Kit): void {
  const wires = new Mesher();
  for (const s of [-1, 1]) {
    const x = (p: V3): V3 => [s * p[0], p[1], p[2]];
    const hard = (z: number): V3 => x([0.46, -0.74, z]);
    const foot = (z: number): V3 => x(add(onDeck(-0.06, z), [0, -0.01, 0]));
    strut(kit, hard(-1.05), foot(-1.02), 0.085, 0.028);
    strut(kit, hard(0.85), foot(0.85), 0.085, 0.028);
    strut(kit, hard(-0.15), foot(-0.96), 0.06, 0.022);
    // Braced side on.
    wires.pipe([hard(-0.98), foot(-0.12)], 0.006, 5);
    wires.pipe([hard(0.8), foot(-0.05)], 0.006, 5);
    // And across, from each side's top to the other float.
    for (const z of [-1.0, 0.82]) wires.pipe([hard(z), [-s * 1.12, -1.1, z + s * 0.02]], 0.006, 5);
    // Boarding steps up to the doors.
    const step = new Mesher();
    const out = sideAt(-0.42, -0.62);
    for (const dz of [-0.11, 0.11])
      step.pipe(
        [x([out - 0.02, -0.6, -0.42 + dz]), x([0.82, -0.86, -0.42 + dz]), foot(-0.42 + dz)],
        0.012,
        7,
      );
    kit.skin("steel").add(step, 45);
    const treads = new Mesher();
    treads.box(x([0.76, -0.805, -0.42]), [0.05, 0.008, 0.13], 0.003);
    treads.box(x([0.91, -0.945, -0.42]), [0.05, 0.008, 0.13], 0.003);
    kit.skin("tread").add(treads, 30);
  }
  // Spreader bars between the floats, with their fairings on the decks.
  for (const z of [-0.98, 0.83]) {
    rod(kit.skin("float"), [-1.12, -1.085, z], [1.12, -1.085, z], 0.1, 0.035, [0, 0, 1], 18);
    for (const s of [-1, 1])
      loft(
        kit.skin("alloy"),
        (u) => ({
          at: [s * lerp(1.0, 1.2, u), lerp(-1.085, -1.095, u), z],
          u: [0, 0, 1],
          v: [0, 1, 0],
          a: 0.11 + 0.06 * u,
          b: 0.04 + 0.012 * u,
        }),
        [0, 0.4, 0.75, 1],
        16,
      );
  }
  kit.skin("steel").add(wires, 50);
}

export interface WaterRudders {
  /** Right and left: each steers about the upright, and in it swings up out of the water. */
  steer: readonly [Joint, Joint];
  lift: readonly [Joint, Joint];
}

function rudders(kit: Kit): WaterRudders {
  const made = [1, -1].map((s) => {
    const pivot: V3 = [s * APART, -1.2, STERN + 0.05];
    const steer = kit.joint(pivot, [0, 1, 0]);
    const lift = kit.joint(pivot, [1, 0, 0], steer);
    // The bracket stays with the float.
    const bracket = new Mesher();
    for (const y of [-1.25, -1.34])
      bracket.box([s * APART, y, STERN + 0.022], [0.035, 0.012, 0.028], 0.004);
    kit.skin("steel").add(bracket, 30);
    const post = new Mesher();
    post.pipe([add(pivot, [0, -0.17, 0]), add(pivot, [0, 0.045, 0])], 0.017, 10);
    // The arm for the cable.
    post.pipe([add(pivot, [-0.09, 0.04, 0]), add(pivot, [0.09, 0.04, 0])], 0.009, 6);
    kit.skin("alloy", steer).add(post, 45);
    loft(
      kit.skin("steel", lift),
      (u) => ({
        at: [s * APART, -1.23 - 0.37 * u, STERN + 0.135 + 0.04 * u],
        u: [1, 0, 0],
        v: [0, 0, 1],
        a: 0.008,
        b: 0.07 * Math.sqrt(Math.max(0.06, 1 - Math.max(0, (u - 0.6) / 0.4) ** 2)),
        square: 3,
      }),
      [0, 0.25, 0.5, 0.6, 0.72, 0.84, 0.93, 1],
      16,
    );
    const arm = new Mesher();
    arm.pipe([add(pivot, [0, -0.04, 0]), add(pivot, [0, -0.07, 0.09])], 0.012, 6);
    dome(kit.skin("chrome", lift), add(pivot, [s * 0.02, -0.05, 0.06]), [s, 0, 0], 0.018, 0.012, 8);
    kit.skin("steel", lift).add(arm, 40);
    // Cable along the deck.
    const cable = new Mesher();
    for (const dx of [-0.085, 0.085])
      cable.pipe(
        [
          add(pivot, [dx, 0.04, 0]),
          add(onDeck(dx * s, 1.6), [s < 0 ? -2 * APART - 2 * dx * s : 0, 0.02, 0]),
          add(onDeck(dx * s, 0.95), [s < 0 ? -2 * APART - 2 * dx * s : 0, 0.012, 0]),
        ],
        0.0035,
        4,
      );
    kit.skin("dark").add(cable, 50);
    return { steer, lift };
  });
  return {
    steer: [made[0]!.steer, made[1]!.steer],
    lift: [made[0]!.lift, made[1]!.lift],
  };
}

/** A skin for each paint, made when first asked for. */
const into =
  (map: Map<PaintName, Skin>) =>
  (paint: PaintName): Skin => {
    let skin = map.get(paint);
    if (!skin) map.set(paint, (skin = new Skin()));
    return skin;
  };

export function buildFloats(kit: Kit): WaterRudders {
  // Modelled once on the right, then moved across for the left.
  const heaps = new Map<PaintName, Skin>();
  shell(into(heaps));
  lifted(into(heaps), 0.0025);
  for (const [paint, skin] of heaps) {
    kit.skin(paint).append(skin, (p) => p);
    kit.skin(paint).append(skin, ([x, y, z]) => [x - 2 * APART, y, z]);
  }
  for (const s of [1, -1]) {
    const map = new Map<PaintName, Skin>();
    fittings(into(map));
    for (const [paint, skin] of map)
      kit.skin(paint).append(skin, ([x, y, z]) => [s > 0 ? x : x - 2 * APART, y, z]);
  }
  mooring(kit);
  gear(kit);
  return rudders(kit);
}
